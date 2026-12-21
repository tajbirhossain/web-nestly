#!/bin/bash
# Run once, yourself, in cPanel > Terminal:   bash ~/nestly-src/deploy/go-live.sh
# Creates the database user, sets an admin password, imports the data and rebuilds the site.
# The admin password is generated here and shown only on your screen.
set -euo pipefail
APP="$HOME/nestly-app"; DB=nestly_site; DB_USER=nestly_app
ADMIN_EMAIL="${1:-admin@nestly.nyc}"
case "$ADMIN_EMAIL" in *"'"*) echo "Please use an email without the ' character."; exit 1;; esac

if [ -f "$APP/.env" ]; then
  echo "$APP/.env already exists, so passwords are left as they are."
else
  random() { openssl rand -base64 48 | tr -dc 'A-Za-z0-9' | head -c "$1"; }
  api() {
    local out
    out=$(uapi --output=jsonpretty Mysql "$@")
    grep -Eq '"status" *: *1' <<<"$out" || { echo "cPanel refused '$1':"; grep -A4 '"errors"' <<<"$out"; return 1; }
  }
  DB_PASS="Db-$(random 28)_7"
  ADMIN_PASSWORD="$(random 5)-$(random 5)-$(random 5)-$(random 5)"
  # A leftover user from an earlier attempt just gets the new password.
  api create_user name="$DB_USER" password="$DB_PASS" >/dev/null 2>&1 || api set_password user="$DB_USER" password="$DB_PASS"
  api set_privileges_on_database user="$DB_USER" database="$DB" privileges=ALL%20PRIVILEGES
  if [ -f "$HOME/nestly-import/nestly.sql" ]; then
    MYSQL_PWD="$DB_PASS" mysql --default-character-set=utf8mb4 -u "$DB_USER" "$DB" < "$HOME/nestly-import/nestly.sql"
    mv "$HOME/nestly-import/nestly.sql" "$HOME/nestly-import/nestly.sql.imported"
    echo "Imported the listings, reviews and other data."
  fi
  mkdir -p "$APP/tmp" "$HOME/nestly-uploads"
  ( umask 077; cat > "$APP/.env" <<EOF
DATABASE_URL='mysql://$DB_USER:$DB_PASS@localhost:3306/$DB'
UPLOAD_DIR='$HOME/nestly-uploads'
ADMIN_EMAIL='$ADMIN_EMAIL'
ADMIN_PASSWORD='$ADMIN_PASSWORD'
ADMIN_SESSION_SECRET='$(random 64)'
DEPLOY_SECRET='$(random 64)'
EOF
  )
  NEW_LOGIN=1
fi

bash "$(dirname "$0")/server-build.sh"

if [ "${NEW_LOGIN:-}" ]; then
  printf '\n==============================\n Admin:    https://nestly.nyc/admin\n Email:    %s\n Password: %s\n==============================\n' "$ADMIN_EMAIL" "$ADMIN_PASSWORD"
  echo "Save it in your password manager. It is also in $APP/.env if you need it again."
fi
