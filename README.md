# UNITY AID

UNITY AID is a community-help platform built with Express, MySQL, and a static HTML/CSS/JavaScript client.

## Run locally

1. Install Node.js and MySQL, then install the project dependencies:

   ```powershell
   npm install
   ```

2. Create a local environment file and set a unique `JWT_SECRET`:

   ```powershell
   Copy-Item .env.example .env
   ```

   Configure the database values in `.env`. Keep `.env` private and never commit it.
   If you host the frontend on a different origin from the API, list its exact HTTPS origin(s) in `CORS_ORIGINS`, separated by commas. Same-origin hosting needs no CORS entry.

3. Create the database and import the schema:

   ```powershell
   mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS unity_aid CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;"
   npm run init-db
   ```

   The schema is designed to be re-run without dropping tables or records. It creates the workflow and safety tables and conditionally adds request contact-sharing, previous-work consent/story, community-job workflow, and volunteer application detail fields when they are missing.

4. Start the server:

   ```powershell
   npm run dev
   ```

   Open `http://localhost:3000`.

## Deploy the pilot

Deploy the Express app and MySQL database as separate services, or use a platform that supports both. In the app host's secret/environment settings, configure `NODE_ENV=production`, a unique long random `JWT_SECRET`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS`, `DB_NAME`, and `DB_SSL=true`. Add the database provider's trusted CA file with `DB_SSL_CA_PATH` if required. The server refuses to start in production without database credentials and TLS.

TLS certificate verification is enabled by default. If a provider presents a self-signed database certificate and the app connects only through an encrypted private service network, set `DB_SSL_REJECT_UNAUTHORIZED=false` to keep TLS encryption while allowing that certificate. This disables server certificate identity verification; do not use it for public database connections. Railway private networking is encrypted with WireGuard, so this setting can be used for a Railway-only private MySQL connection.

Use HTTPS, restrict the database network allowlist to the app host and the backup PC, and give the app a database user with only the permissions it needs. Keep `uploads/` on a persistent disk or move uploads to private object storage before launch; many app hosts erase local files on redeploy. Same-origin app hosting is simplest; configure `CORS_ORIGINS` only for exact trusted frontend origins if the app and UI must be split.

Create the hosted database in its provider console first. From a trusted operator PC, install the MySQL client tools and configure a one-time schema-admin login path (the password is prompted interactively):

```powershell
mysql_config_editor set --login-path=unity-aid-schema-admin --host=YOUR_DB_HOST --user=YOUR_SCHEMA_ADMIN --password
.\scripts\import-schema.ps1
```

The login path and importer require TLS certificate verification. Use the same non-default port in the login path if your provider requires one. Then configure the app's separate, least-privilege DB user in the app host's environment, set `NODE_ENV=production`, and run `npm start`. Check `https://YOUR_APP_HOST/api/test` to confirm the app can reach MySQL. Keep this as an invited pilot: free database hosting has no emergency-service uptime guarantee.

## Pilot access and 50-member cap

Anyone can explore public community posts and resources without signing in. Creating an account submits an application; an administrator must approve it before the applicant can log in. The database enforces a maximum of 50 approved non-admin members and caps pending applications at 50. Existing accounts are kept approved when the schema upgrade runs.

The 50-member limit controls account access, not all database growth: users can still create posts, messages, and uploaded images. Monitor usage, keep backups, and remove old uploads/data under a documented retention policy.

To bootstrap a trusted administrator, create a regular account, then promote that account from a private MySQL session. Run this only for an account you control:

```sql
UPDATE users
SET role = 'Admin', approval_status = 'Approved'
WHERE email = 'trusted-admin@example.com';
```

Never add a public admin-role selector.

## Maps

Map and address-autocomplete features need a Google Maps JavaScript API key. Set `GOOGLE_MAPS_API_KEY` in the server environment to enable them; the rest of the platform works without it. The browser necessarily receives this key, so restrict it by HTTP referrer and only enable the APIs the app uses. Rotate any key that was previously committed in the repository.

## Main community workflows

- Members can post help requests and community jobs, accept work, message participants, and follow completion through requester confirmation.
- Saved location is private and used for approximate distance matching. Public map visibility is a separate opt-in.
- Request contact numbers are only shared with the requester and assigned helper when the requester explicitly opts in.
- Members can report requests or accounts and block other members. Administrators can review the moderation queue.
- The homepage Previous Works section shows only resolved requests or completed tasks whose owner opted in and supplied a separate public summary. Account names, original titles, and exact locations are excluded; photos are included only when present and sharing was approved. The built-in showcase examples are illustrative, not real cases.
- Volunteer, NGO, and donor applications capture service area, offered skills/resources, availability, experience, motivation, and safety consent. Administrators review the details and leave a note when rejecting; approval grants the matching account role.
- The administrator workspace can list, add, edit, and delete members, help requests, community tasks, and resources. Admins can reset a member password by entering a new one in the member editor; leaving it blank keeps the current password. Passwords are never displayed or retrievable. Deleting a member also deletes linked account records; the last active administrator cannot be demoted or removed.

## Daily database backup to a Windows PC

The optional backup script uses the MySQL client, downloads a consistent SQL dump over TLS, and removes local dumps older than 30 days. The PC must be on and connected at the scheduled time; this does not replace the database host's backup.

1. Install the MySQL client tools on the Windows PC and ensure `mysql_config_editor` and `mysqldump` are on `PATH`.
2. Create a separate, least-privilege database backup account on the hosted MySQL instance. Restrict its network access to the PC's current public IP if the provider supports IP allowlisting.
3. Configure the MySQL login path interactively; the password is prompted for and is not placed in the command line:

   ```powershell
   mysql_config_editor set --login-path=unity-aid-backup --host=YOUR_DB_HOST --user=YOUR_BACKUP_USER --password
   ```

4. Run and verify one backup:

   ```powershell
   .\scripts\backup-database.ps1
   ```

   By default files are saved in `%USERPROFILE%\UnityAidBackups`. To verify recovery, configure a second login path for a separate, local test MySQL instance (never restore a test dump through the production login):

   ```powershell
   mysql_config_editor set --login-path=unity-aid-restore-test --host=127.0.0.1 --user=YOUR_LOCAL_TEST_USER --password
   cmd.exe /c "mysql --login-path=unity-aid-restore-test < ""%USERPROFILE%\UnityAidBackups\unity-aid-YYYYMMDD-HHMMSS.sql"""
   ```

5. In Windows Task Scheduler, create a daily task at a quiet time (for example 03:00), running as the same Windows account that configured the login path. Set the action to run `powershell.exe` with arguments `-NoProfile -ExecutionPolicy Bypass -File "FULL_PATH_TO_REPOSITORY\scripts\backup-database.ps1"` and enable **Run task as soon as possible after a scheduled start is missed**.

Database dumps contain account, request, and possibly location information. Keep the PC's disk encrypted (for example with BitLocker), restrict access to the backup folder, and test a restore periodically.
