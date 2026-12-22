// Saves one encrypted copy of the live database, and of any photo or file not copied yet,
// to the private backup bucket. Only reads from the database. See README.md.
//
//   LIVE_DATABASE_URL, BACKUP_SUPABASE_KEY, BACKUP_PASSPHRASE,
//   BACKUP_BUCKET, BACKUP_S3_ENDPOINT, BACKUP_S3_KEY_ID, BACKUP_S3_SECRET
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as b from "./common.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));

// Everything is read inside one transaction and pg_dump joins the same snapshot, so
// customers, sign-ins and the file list all show the same instant.
// auth: only who can sign in. Open sessions and one-time codes are left out on purpose.
const EXPORT = String.raw`
begin isolation level repeatable read read only;
select pg_export_snapshot() as snap \gset
\setenv SNAP :snap
\copy (select to_jsonb(u) from auth.users u) to 'copy/auth-users.jsonl'
\copy (select to_jsonb(i) from auth.identities i) to 'copy/auth-identities.jsonl'
\copy (select to_jsonb(o) from storage.objects o where to_jsonb(o)->>'archived_at' is null and coalesce(to_jsonb(o)->>'is_delete_marker', 'false') = 'false') to 'copy/files.jsonl'
\copy (select filename from cuadrix_ops.applied_migrations order by 1) to 'copy/migrations.txt'
\o copy/counts.txt
select format('select %L, count(*) from %I.%I', schemaname || '.' || tablename, schemaname, tablename)
  from pg_tables where schemaname in ('public', 'cuadrix_ops') order by 1 \gexec
\o
\! pg_dump -d "$DB_URL" --snapshot="$SNAP" -Fc -n public -n cuadrix_ops -f copy/database.dump 2> pg_dump.log && touch pg_dump.ok
commit;
`;

/** Rows written by \copy: JSON, with backslashes doubled by the COPY format. */
const readRows = (file) => readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l.replace(/\\\\/g, "\\")));

b.main(() => b.withWorkDir(async (dir) => {
  const db = b.need("LIVE_DATABASE_URL");
  const key = b.need("BACKUP_SUPABASE_KEY");
  const api = b.apiUrl(process.env.BACKUP_SUPABASE_URL, db);
  const bucket = b.storage();
  const startedAt = new Date();

  const copy = join(dir, "copy");
  mkdirSync(copy);
  b.psql("Copying the database", db, EXPORT, dir);
  if (!existsSync(join(dir, "pg_dump.ok"))) throw new Error(`Copying the database failed:\n${readFileSync(join(dir, "pg_dump.log"), "utf8").slice(-2000)}`);
  b.run("Checking the database copy", "pg_restore", ["-l", join(copy, "database.dump")]);

  const objects = readRows(join(copy, "files.jsonl"));
  const copies = bucket.list("files/");
  const out = join(dir, "out");
  mkdirSync(join(out, "files"), { recursive: true });
  mkdirSync(join(out, "nightly"));

  // Photos and files first: a nightly copy is only saved once every file it lists is safe.
  const failed = [];
  await b.each(b.filesDue(objects, copies), async (o) => {
    const res = await b.storageFetch(api, key, `object/authenticated/${b.objectPath(o)}`);
    if (!res.ok) return void failed.push({ o, status: res.status });
    const plain = join(dir, `plain-${o.id}`);
    writeFileSync(plain, Buffer.from(await res.arrayBuffer()));
    const size = o.metadata?.size;
    if (size != null && statSync(plain).size !== Number(size)) return void failed.push({ o, status: "wrong size" });
    b.encrypt(dir, plain, join(out, b.fileKey(o)));
  });
  let gone = new Set();
  if (failed.length) {
    // Someone may have deleted or replaced a photo while we were copying. That's fine; anything else isn't.
    const now = new Set(b.psql("Checking the file list", db, "select id || '|' || coalesce(version, '') from storage.objects", dir).split("\n"));
    const still = failed.filter(({ o }) => now.has(`${o.id}|${o.version ?? ""}`));
    if (still.length) throw new Error(`Some photos or files could not be copied (answer: ${[...new Set(still.map((f) => f.status))].join(", ")}). If it says 400, 401 or 403, check BACKUP_SUPABASE_KEY.`);
    gone = new Set(failed.map(({ o }) => o.id));
  }
  bucket.upload(join(out, "files"), "files/");

  // The database structure travels with the data, so a copy can be restored even without GitHub.
  cpSync(join(HERE, "..", "migrations"), join(copy, "supabase", "migrations"), { recursive: true });
  cpSync(join(HERE, "..", "auto"), join(copy, "supabase", "auto"), { recursive: true });
  writeFileSync(join(copy, "manifest.json"), JSON.stringify({
    format: 1,
    startedAt: startedAt.toISOString(),
    project: b.projectRef(db),
    files: objects.filter((o) => !gone.has(o.id)).map((o) => ({ ...o, key: b.fileKey(o) })),
  }));

  const name = `${startedAt.toISOString().slice(0, 19).replace(/:/g, "-")}Z.tar.gpg`;
  b.run("Packing", "tar", ["-czf", join(dir, "copy.tar.gz"), "-C", copy, "."]);
  b.encrypt(dir, join(dir, "copy.tar.gz"), join(out, "nightly", name));
  bucket.upload(join(out, "nightly"), "nightly/");
  if (!bucket.list(`nightly/${name}`).length) throw new Error("The copy was uploaded but is not in the bucket.");

  const late = b.overdue([...copies, ...bucket.list("nightly/")]).length > 0;
  const warning = late ? "Old backup copies are not being erased. Check the 25-day delete rule on the bucket." : "";
  if (warning) console.log(`::warning::${warning}`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `name=${name}\nwarning=${warning}\n`);
  console.log(`Saved and encrypted: ${name}`);
}));
