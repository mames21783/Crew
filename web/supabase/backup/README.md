# Nightly backup

Every night at about 2:23 AM New York, GitHub (**Actions → Nightly backup**):

1. Copies the live database (customers, prices, settings, estimates, invoices, sign-ins) and any new photo, logo or file.
2. Encrypts everything, then puts it in a private Cloudflare R2 bucket named `cuadrix-backups`. Only someone with the backup password can open it.
3. Restores that copy into a throwaway database, and checks that every table, sign-in and file came back.

Copies erase themselves after 25 days. This is on top of Supabase Pro's own daily backup, which has no photos in it.

If a night is missed, the app's morning check sends Michael a WhatsApp and an email.

## One-time setup (Michael, on a computer, about 15 minutes)

**1. Make the backup password**
In your password manager, add an entry called **Cuadrix backup password** and let it generate a password of 32 or more letters and numbers.
Without it the copies can't be opened, by anyone, ever. Print it or write it down too, and keep that at home. Never send it in a chat or a screenshot.

**2. Make the storage** (free up to 10 GB)
- Open [dash.cloudflare.com/?to=/:account/r2](https://dash.cloudflare.com/?to=/:account/r2) and sign in with the account that has the robot check.
- If it asks, finish adding R2 to the account. It may ask for a card.
- **Create bucket** → name it `cuadrix-backups` → **Create bucket**. Leave everything else alone. Never turn on public access.

**3. Make old copies erase themselves**
In the bucket, open **Settings**:
- **Object Lifecycle Rules → Add rule**: name `erase after 25 days`, delete objects after **25** days, for the whole bucket → **Save changes**.
- **Bucket lock rules → Add rule**: name `no erasing for 7 days`, keep for **7** days, for the whole bucket → **Save changes**. Then nobody can destroy a new copy, even with our keys.

**4. Make the storage key**
- Back on the R2 page, next to **API Tokens**, click **Manage** → **Create Account API token**.
- Permission **Object Read & Write**, only for the bucket `cuadrix-backups`, no end date → create it.
- Keep that page open for step 6. It shows its secret only once.

**5. Make the photo key**
Supabase → project **cuadrix** (not cuadrix-test) → **Project Settings → API Keys** → add a new **secret key** named `backup`. Copy it.

**6. Give them to GitHub**
Open [New repository secret](https://github.com/mames21783/crew/settings/secrets/actions/new) and add these five, one at a time:

| Name | Secret |
| --- | --- |
| `BACKUP_PASSPHRASE` | the password from step 1 |
| `BACKUP_S3_KEY_ID` | **Access Key ID** from step 4 |
| `BACKUP_S3_SECRET` | **Secret Access Key** from step 4 |
| `BACKUP_S3_ENDPOINT` | the `https://….r2.cloudflarestorage.com` address from step 4 |
| `BACKUP_SUPABASE_KEY` | the secret key from step 5 |

**7. Try it**
[Nightly backup](https://github.com/mames21783/crew/actions/workflows/nightly-backup.yml) → **Run workflow**. Green in about 5 minutes means the copy was saved and a restore of it worked.

## Restoring for real (Claude does this with Michael)

First choice: Supabase → **cuadrix → Database → Backups**. It is faster. Use these copies when Supabase's can't help: the project or account is gone, the damage is older than 7 days, or photos were lost.

A restore **never goes on top of the live project**. `restore.mjs` refuses the project the copy came from, and any project that has people in it.

1. Make a new, empty Supabase project (Postgres 17, Oregon).
2. On Michael's own computer, with Node 22, `psql` and `pg_restore` 17, `gpg` and `aws` installed, set `RESTORE_DATABASE_URL` (the new project's **Session pooler** address), `RESTORE_SUPABASE_KEY` (its secret key), `BACKUP_PASSPHRASE`, `BACKUP_BUCKET=cuadrix-backups` and the three `BACKUP_S3_*` values. Then:
   ```bash
   node web/supabase/backup/restore.mjs latest     # or a night: 2026-12-23T07-23-00Z.tar.gpg
   ```
3. These are settings, not data, so set them again in the new project: Auth (Site URL, redirect URLs, email sender and templates, phone sign-in, robot check, rate limits).
4. In Vercel, point the app at the new project (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`) and redeploy. Update `LIVE_DATABASE_URL` and `BACKUP_SUPABASE_KEY` in GitHub.
5. Delete again any account that asked to be deleted after that night (HQ → Needs you).

Everyone has to sign in again. Sessions are left out of the copies on purpose.

## Good to know (for Claude)

- **Deleted accounts.** Owners are promised their data is gone within 30 days, and copies last up to 26. So delete accounts within 3 days of the request.
- **Photos** are saved once and saved again every 12 days, so a photo's copy never expires while the photo exists. File names in the bucket are scrambled. The list of which is which is inside each night's encrypted copy.
- **The repo and its logs are public.** These scripts print no data, names or counts, and database errors are cut down to codes. Keep it that way, and never upload a workflow artifact here.
- **New tables** in `public` are included with no extra work. A new schema is not. Add it in `backup.mjs`.
- `check.sh` runs the whole circle on fake data (pull request check **Backup check**).
- After changing `BACKUP_PASSPHRASE`, the next run copies every photo again with the new one. Keep the old password for 26 days, to open the older copies.
