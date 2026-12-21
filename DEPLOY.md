# Hosting on cPanel

The site runs as a Node.js app on cPanel, with MariaDB ("MySQL Databases") and photos on the
server's disk. `.github/workflows/deploy.yml` tests every pull request and deploys `main`.

## One-time setup
1. **Database:** MySQL Database Wizard → create a database and a user with all privileges.
2. **Data:** phpMyAdmin → select the database → Import `migration/nestly.sql`
   (made by `node --env-file=.env.local scripts/export-neon.mjs`; export again just before go-live).
3. **Photos:** create `/home/<account>/nestly-uploads` and copy `migration/uploads/` into it.
4. **App:** Setup Node.js App → Node 24, Production mode, application root `nestly-app`,
   URL `nestly.nyc`, startup file `app.js`. Do not run "NPM Install".
5. **App environment variables:** `DATABASE_URL` (`mysql://user:password@localhost:3306/dbname`,
   URL-encode symbols in the password), `UPLOAD_DIR`, `DEPLOY_SECRET` (24+ random characters),
   and `ADMIN_*`, `RESEND_API_KEY`, `EMAIL_FROM`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID` as in `.env.example`.
6. **GitHub → Settings → Secrets and variables → Actions**
   - Secrets: `SSH_HOST`, `SSH_USER`, `SSH_KEY` (private key authorised in cPanel → SSH Access),
     `SSH_KNOWN_HOSTS`, `DEPLOY_SECRET` (same value as in the app).
   - Variables: `APP_DIR` (`/home/<account>/nestly-app`), `SITE_URL` (`https://nestly.nyc`),
     `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, and `DEPLOY_ENABLED` = `true` when everything above is done.

## Rollback
Each deploy keeps the previous build in `release.previous`; swap the folders and restart the app,
or revert the commit and let it deploy again.

## Backups
Set up cPanel backups (or a cron job running `mysqldump`) for the database and `nestly-uploads`.
