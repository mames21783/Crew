#!/usr/bin/env bash
# GitHub's machines come with an older pg_dump, which refuses to copy a version 17 database.
set -euo pipefail
sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y >/dev/null
sudo apt-get install -y -q postgresql-client-17 >/dev/null
echo "/usr/lib/postgresql/17/bin" >> "$GITHUB_PATH"
/usr/lib/postgresql/17/bin/pg_dump --version
