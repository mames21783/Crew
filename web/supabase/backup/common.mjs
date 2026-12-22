// Shared by backup.mjs and restore.mjs. The repo and its Actions logs are PUBLIC:
// never print a row, a file name, a count of customers or a raw database error here.
import { spawnSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Copies are erased by the storage bucket's own rule after this many days (README.md, step 3). */
export const KEEP_DAYS = 25;
/** A photo's copy is saved again once it is this old, so it never expires while the photo still exists. */
export const REFRESH_DAYS = 12;

const DAY = 24 * 3600 * 1000;

export function need(name) {
  const value = (process.env[name] ?? "").trim();
  if (!value) throw new Error(`${name} is missing. See web/supabase/backup/README.md.`);
  return value;
}

export function passphrase() {
  const value = need("BACKUP_PASSPHRASE");
  if (value.length < 24) throw new Error("BACKUP_PASSPHRASE is too short. Use a generated password of 24 characters or more.");
  return value;
}

/** Runs a program. Its output is returned, never printed; `safeErrors` says its error text has no customer data. */
export function run(what, cmd, args, { env, cwd, safeErrors = false } = {}) {
  const r = spawnSync(cmd, args, { cwd, env: { ...process.env, ...env }, encoding: "utf8", maxBuffer: 1 << 30 });
  if (r.error) throw new Error(`${what}: could not run ${cmd} (${r.error.code})`);
  if (r.status !== 0) throw new Error(`${what} failed${safeErrors ? `:\n${(r.stderr || r.stdout).trim().slice(-2000)}` : ""}`);
  return r.stdout;
}

/** A psql script. Errors come back as codes only (sqlstate), because the full text can quote a customer's row. */
export function psql(what, url, script, cwd) {
  const file = join(cwd, "script.sql");
  writeFileSync(file, script);
  return run(what, "psql", ["-d", url, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=sqlstate", "-f", file], {
    cwd,
    safeErrors: true,
    env: { DB_URL: url, PGCONNECT_TIMEOUT: "20", PGAPPNAME: "cuadrix-backup" },
  });
}

/** Private scratch folder with the decrypted data; always removed. */
export async function withWorkDir(fn) {
  const dir = mkdtempSync(join(tmpdir(), "cuadrix-backup-")); // mkdtemp makes it readable by this user only
  try {
    writeFileSync(join(dir, "passphrase"), passphrase(), { mode: 0o600 });
    return await fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const gpg = (dir) => ["--batch", "--yes", "--quiet", "--no-symkey-cache", "--pinentry-mode", "loopback", "--passphrase-file", join(dir, "passphrase")];

export function encrypt(dir, from, to) {
  run("Encrypting", "gpg", [...gpg(dir), "--symmetric", "--cipher-algo", "AES256", "--output", to, from]);
}

/** Fails if the passphrase is wrong or the copy was damaged or changed. */
export function decrypt(dir, from, to) {
  run("Decrypting (wrong passphrase, or a damaged copy)", "gpg", [...gpg(dir), "--output", to, "--decrypt", from]);
}

// --- Storage bucket (Cloudflare R2, through its S3-compatible API) ---------

export function storage() {
  const bucket = need("BACKUP_BUCKET");
  const env = {
    AWS_ACCESS_KEY_ID: need("BACKUP_S3_KEY_ID"),
    AWS_SECRET_ACCESS_KEY: need("BACKUP_S3_SECRET"),
    AWS_DEFAULT_REGION: "auto",
    AWS_REQUEST_CHECKSUM_CALCULATION: "when_required",
    AWS_RESPONSE_CHECKSUM_VALIDATION: "when_required",
  };
  // Cloudflare's page shows the address with or without the bucket on the end; take either.
  const endpoint = new URL(need("BACKUP_S3_ENDPOINT")).origin;
  const aws = (what, args) => run(what, "aws", [...args, "--endpoint-url", endpoint], { env, safeErrors: true });
  return {
    list(prefix) {
      const out = aws("Listing the backup bucket", ["s3api", "list-objects-v2", "--bucket", bucket, "--prefix", prefix, "--output", "json"]);
      return (out.trim() ? (JSON.parse(out).Contents ?? []) : []).map((o) => ({ key: o.Key, at: new Date(o.LastModified), size: o.Size }));
    },
    upload(dir, prefix) {
      aws("Uploading to the backup bucket", ["s3", "cp", dir, `s3://${bucket}/${prefix}`, "--recursive", "--only-show-errors"]);
    },
    download(key, to) {
      aws("Downloading from the backup bucket", ["s3", "cp", `s3://${bucket}/${key}`, to, "--only-show-errors"]);
    },
  };
}

// --- Supabase ---------------------------------------------------------------

/** "abc123" from postgresql://postgres.abc123:...@...pooler.supabase.com or ...@db.abc123.supabase.co; "" for a local database. */
export function projectRef(dbUrl) {
  const u = new URL(dbUrl);
  return decodeURIComponent(u.username).match(/^[^.]+\.([a-z0-9]{16,})$/)?.[1] ?? u.hostname.match(/^db\.([a-z0-9]{16,})\.supabase\.co$/)?.[1] ?? "";
}

export function apiUrl(override, dbUrl) {
  if (override) return override.replace(/\/+$/, "");
  const ref = projectRef(dbUrl);
  if (!ref) throw new Error("Can't tell which Supabase project this database address belongs to. Use the Session pooler address.");
  return `https://${ref}.supabase.co`;
}

/** A stored file (row of storage.objects) → its name in the backup bucket. A replaced
 *  file, or a new backup password, gives a new name, so it is copied again. */
export function fileKey(o) {
  return `files/${createHmac("sha256", passphrase()).update(JSON.stringify([o.bucket_id, o.name, o.version ?? o.updated_at])).digest("hex")}.gpg`;
}

/** The files with no copy yet, or whose copy is old enough to be saved again. */
export function filesDue(objects, copies, now = new Date()) {
  const at = new Map(copies.map((c) => [c.key, c.at.getTime()]));
  return objects.filter((o) => !(now.getTime() - (at.get(fileKey(o)) ?? 0) < REFRESH_DAYS * DAY));
}

/** Copies the bucket should have erased by now. */
export function overdue(copies, now = new Date()) {
  return copies.filter((c) => now.getTime() - c.at.getTime() > (KEEP_DAYS + 3) * DAY);
}

export const objectPath = (o) => [o.bucket_id, ...o.name.split("/")].map(encodeURIComponent).join("/");

export async function storageFetch(base, key, path, init = {}) {
  let last;
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 2000 * attempt));
    try {
      last = await fetch(`${base}/storage/v1/${path}`, {
        ...init,
        headers: { apikey: key, Authorization: `Bearer ${key}`, ...init.headers },
        signal: AbortSignal.timeout(120_000),
      });
      if (last.status < 500 && last.status !== 429) return last;
    } catch {
      last = undefined;
    }
  }
  if (!last) throw new Error("Supabase file storage did not answer");
  return last;
}

/** Runs `fn` over `items`, a few at a time. */
export async function each(items, fn, atOnce = 6) {
  const queue = [...items];
  await Promise.all(Array.from({ length: atOnce }, async () => { while (queue.length) await fn(queue.shift()); }));
}

/** Prints only our own words; GitHub shows ::error:: lines at the top of the run. */
export function main(fn) {
  fn().catch((e) => {
    console.error(`::error::${String(e.message).replace(/\r?\n/g, "%0A")}`);
    process.exit(1);
  });
}
