// Puts a nightly copy into an EMPTY Supabase project, then checks everything arrived.
// Refuses the project the copy came from, and any project that already has people in it.
//
//   node restore.mjs latest            (or a name like 2026-12-23T07-23-00Z.tar.gpg)
//
//   RESTORE_DATABASE_URL, RESTORE_SUPABASE_KEY, BACKUP_PASSPHRASE,
//   BACKUP_BUCKET, BACKUP_S3_ENDPOINT, BACKUP_S3_KEY_ID, BACKUP_S3_SECRET
import { mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import * as b from "./common.mjs";

// auth tables belong to Supabase and differ a little between versions, so rows go in by
// column name, using the columns this project has.
const loadAuth = (table, file) => String.raw`
create temp table incoming (doc jsonb);
\copy incoming from '${file}'
do $$
declare cols text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into cols
  from information_schema.columns
  where table_schema = 'auth' and table_name = '${table}' and is_generated = 'NEVER'
    and column_name in (select jsonb_object_keys(doc) from incoming);
  if cols is not null then
    execute format('insert into auth.%I (%s) select %s from incoming, lateral jsonb_populate_record(null::auth.%I, doc)', '${table}', cols, cols, '${table}');
  end if;
end $$;
drop table incoming;
`;

const COUNTS = String.raw`
select format('select %L, count(*) from %I.%I', schemaname || '.' || tablename, schemaname, tablename)
  from pg_tables where schemaname in ('public', 'cuadrix_ops') order by 1 \gexec
`;

b.main(() => b.withWorkDir(async (dir) => {
  const which = process.argv[2];
  if (!which) throw new Error("usage: node restore.mjs latest | NAME.tar.gpg");
  const db = b.need("RESTORE_DATABASE_URL");
  const key = b.need("RESTORE_SUPABASE_KEY");
  const api = b.apiUrl(process.env.RESTORE_SUPABASE_URL, db);
  const bucket = b.storage();

  let name = which;
  if (which === "latest") {
    name = bucket.list("nightly/").map((o) => o.key.slice("nightly/".length)).sort().at(-1);
    if (!name) throw new Error("There are no backup copies in the bucket.");
  }
  bucket.download(`nightly/${name}`, join(dir, "copy.gpg"));
  b.decrypt(dir, join(dir, "copy.gpg"), join(dir, "copy.tar.gz"));
  const copy = join(dir, "copy");
  mkdirSync(copy);
  b.run("Unpacking", "tar", ["-xzf", join(dir, "copy.tar.gz"), "-C", copy]);
  const manifest = JSON.parse(readFileSync(join(copy, "manifest.json"), "utf8"));
  if (manifest.format !== 1) throw new Error("This copy was made by a newer version of the backup.");
  console.log(`Opened the copy from ${manifest.startedAt}.`);

  // Safety: never on top of real data.
  if (manifest.project && manifest.project === b.projectRef(db)) throw new Error("STOPPED: this is the live project the copy came from. Restore into a new, empty project.");
  const people = b.psql("Checking the target is empty", db, `
select count(*) from auth.users;
select case when to_regclass('public.businesses') is null then 'select 0' else 'select count(*) from public.businesses' end \\gexec
select count(*) from storage.objects;
`, dir).trim().split("\n");
  if (people.length !== 3 || people.some((n) => n !== "0")) throw new Error("STOPPED: this project already has people, businesses or files in it. Restore into a new, empty project.");

  // 1. The structure: the same migrations the live database had that night.
  const applied = new Set(readFileSync(join(copy, "migrations.txt"), "utf8").split("\n").filter(Boolean));
  const migrations = join(copy, "supabase", "migrations");
  for (const file of readdirSync(migrations)) if (!applied.has(file)) rmSync(join(migrations, file));
  b.run("Building the tables", "bash", [join(copy, "supabase", "auto", "apply.sh"), db], { safeErrors: true, env: { GITHUB_STEP_SUMMARY: "/dev/null", DB_LABEL: "restore target" } });
  console.log("Tables built.");

  // 2. The data, all or nothing. "replica" keeps triggers from firing on rows that already went through them.
  b.run("Reading the database copy", "pg_restore", ["--data-only", "-n", "public", "-n", "cuadrix_ops", "-f", join(dir, "data.sql"), join(copy, "database.dump")]);
  b.psql("Loading the data", db, String.raw`
begin;
set local session_replication_role = replica;
do $$
declare t record;
begin
  for t in select schemaname, tablename from pg_tables where schemaname in ('public', 'cuadrix_ops') loop
    execute format('truncate table %I.%I cascade', t.schemaname, t.tablename);
  end loop;
end $$;
${loadAuth("users", "copy/auth-users.jsonl")}
${loadAuth("identities", "copy/auth-identities.jsonl")}
\i data.sql
commit;
`, dir);
  console.log("Data loaded.");

  // 3. Photos and files, through the storage service so it keeps its own records right.
  mkdirSync(join(dir, "files"));
  await b.each(manifest.files, async (f) => {
    const enc = join(dir, "files", `${f.id}.gpg`);
    const plain = join(dir, "files", f.id);
    bucket.download(f.key, enc);
    b.decrypt(dir, enc, plain);
    const body = readFileSync(plain);
    if (f.metadata?.size != null && body.length !== Number(f.metadata.size)) throw new Error("A restored file has the wrong size.");
    const res = await b.storageFetch(api, key, `object/${b.objectPath(f)}`, {
      method: "POST",
      body,
      headers: {
        "content-type": f.metadata?.mimetype || "application/octet-stream",
        "cache-control": f.metadata?.cacheControl || "max-age=3600",
        "x-upsert": "true",
      },
    });
    if (!res.ok) throw new Error(`A file could not be put back (answer: ${res.status}).`);
    rmSync(enc);
    rmSync(plain);
  });
  console.log("Photos and files put back.");

  // 4. Proof: every table has the same number of rows as that night, and every person and file is there.
  const want = readFileSync(join(copy, "counts.txt"), "utf8").trim().split("\n").sort();
  const got = b.psql("Counting", db, COUNTS, dir).trim().split("\n").sort();
  const wrong = [...want.filter((l) => !got.includes(l)), ...got.filter((l) => !want.includes(l))].map((l) => l.split("|")[0]);
  if (wrong.length) throw new Error(`These tables don't match the copy: ${[...new Set(wrong)].join(", ")}`);
  const lines = (file) => readFileSync(join(copy, file), "utf8").split("\n").filter(Boolean).length;
  const [users, identities, files] = b.psql("Counting", db, "select count(*) from auth.users; select count(*) from auth.identities; select count(*) from storage.objects;", dir).trim().split("\n").map(Number);
  if (users !== lines("auth-users.jsonl") || identities !== lines("auth-identities.jsonl")) throw new Error("Not every sign-in came back.");
  if (files !== manifest.files.length) throw new Error("Not every photo or file came back.");
  console.log(`Restore checked: all ${want.length} tables, sign-ins, photos and files match the copy.`);
}));
