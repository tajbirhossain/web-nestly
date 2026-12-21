#!/bin/bash
# Run once on the server. Asks for the passwords (typing is hidden) and writes
# ~/nestly-app/.env, readable only by your account.
set -euo pipefail
APP="$HOME/nestly-app"
read -rp  "Database user name: " DB_USER
read -rsp "Database user password: " DB_PASS; echo
read -rp  "Admin sign-in email: " ADMIN_EMAIL
read -rsp "New admin password (12+ characters): " ADMIN_PASSWORD; echo
[ ${#ADMIN_PASSWORD} -ge 12 ] || { echo "Admin password is too short."; exit 1; }
case "$ADMIN_PASSWORD$ADMIN_EMAIL" in *"'"*) echo "Please avoid the ' character."; exit 1;; esac
MYSQL_PWD="$DB_PASS" mysql -u "$DB_USER" nestly_site -e "select 1" >/dev/null || { echo "Could not sign in to the database."; exit 1; }
ENC=$(P="$DB_PASS" /opt/alt/alt-nodejs24/root/usr/bin/node -e 'process.stdout.write(encodeURIComponent(process.env.P).replace(/\x27/g,"%27"))')
mkdir -p "$APP" "$HOME/nestly-uploads"
umask 077
cat > "$APP/.env" <<EOF
DATABASE_URL='mysql://$DB_USER:$ENC@localhost:3306/nestly_site'
UPLOAD_DIR='$HOME/nestly-uploads'
ADMIN_EMAIL='$ADMIN_EMAIL'
ADMIN_PASSWORD='$ADMIN_PASSWORD'
ADMIN_SESSION_SECRET='$(openssl rand -hex 32)'
DEPLOY_SECRET='$(openssl rand -hex 32)'
NEXT_PUBLIC_SITE_URL='https://nestly.nyc'
EOF
if [ -f "$HOME/nestly-import/nestly.sql" ]; then
  MYSQL_PWD="$DB_PASS" mysql --default-character-set=utf8mb4 -u "$DB_USER" nestly_site < "$HOME/nestly-import/nestly.sql"
  mv "$HOME/nestly-import/nestly.sql" "$HOME/nestly-import/nestly.sql.imported"
  echo "Imported the listings, reviews and other data."
fi
mkdir -p "$APP/tmp" && touch "$APP/tmp/restart.txt"
echo "Saved $APP/.env"
