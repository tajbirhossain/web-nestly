# Hosting on cPanel

The site runs as a Node.js app on cPanel, with MariaDB ("MySQL Databases") and photos on the
server's disk. `.github/workflows/deploy.yml` tests every pull request and deploys `main` by running
`deploy/server-build.sh` on the server (the host's glibc is too old for Turbopack, so it builds with webpack).

## One-time setup
1. **Database:** MySQL Database Wizard → create a database and a user with all privileges.
2. **Data:** phpMyAdmin → select the database → Import `migration/nestly.sql`
   (made by `node --env-file=.env.local scripts/export-neon.mjs`; export again just before go-live).
3. **Photos:** create `/home/<account>/nestly-uploads` and copy `migration/uploads/` into it.
4. **App:** Setup Node.js App → Node 24, Production, application root `nestly-app`, URL `nestly.nyc`,
   startup file `app.js`. Do not run "NPM Install".
5. **Secrets:** in cPanel Terminal run `bash ~/nestly-src/deploy/go-live.sh` (database user,
   admin password, data import and build).
6. **GitHub → Settings → Secrets and variables → Actions**
   - Secrets: `SSH_HOST`, `SSH_USER`, `SSH_KEY`, `SSH_KNOWN_HOSTS`.
   - Variables: `SITE_URL` (`https://nestly.nyc`) and `DEPLOY_ENABLED` = `true`.
   - The deploy key is added to `~/.ssh/authorized_keys` on the server with a forced command, so it can only
     update Nestly and cannot open a shell or touch the other sites on the account:
     `command="cd ~/nestly-src && git fetch -q --depth 1 origin main && git checkout -q -f FETCH_HEAD && bash deploy/server-build.sh",restrict ssh-ed25519 AAAA… github-actions-deploy-nestly`
   - To revoke it, delete that line from `~/.ssh/authorized_keys` and the secrets in GitHub.

## Automatic deploys

Every push to `main` runs the tests and type-check, then deploys to cPanel and checks `/apartments`. Pull requests only run the tests.

## Rollback
Revert the commit and let it deploy again.

## Backups
Set up cPanel backups (or a cron job running `mysqldump`) for the database and `nestly-uploads`.
