# Gathered Type Blog

For a fresh local install follow [docs/blog-setup.md](docs/blog-setup.md). Keep PostgreSQL, uploads, and the site on local addresses. Use an empty database, filesystem media, a fresh Payload secret, and blank optional integration settings. Let the operator create their administrator account directly in the browser.

The application uses Next.js and Payload. Collection and global config live in `src/collections/` and `src/globals/`. Reader strings live in `src/i18n/`. Run `pnpm generate:types` and `pnpm generate:importmap` after changing the CMS config. `pnpm typecheck` runs both commands. Persist schema changes as reviewed migrations in `src/migrations/`. Verify migrations against a local database before running a production build.

Keep actual credentials, database volumes, local uploads, and generated build output out of version control. Keep license notices with bundled assets.

## Installation-specific pack

`src/site-pack/defaults.json` defines the bundled installation. The standard build, development, and Payload CLI scripts resolve it through `scripts/prepare-site.mjs`. A public deployment can override individual settings with `site-overrides.json` at the checkout root. See [the setup guide](docs/blog-setup.md#installation-specific-defaults).

## Database backups

`src/lib/database-backups/` runs PostgreSQL dumps and manages private object
storage. `src/globals/DatabaseBackupSettings.ts` and
`src/collections/DatabaseBackupRuns.ts` hold admin-only settings and run history.
`src/endpoints/databaseBackups.ts` connects the existing jobs tick and admin
action. Keep changes additive and ship reviewed Payload migrations. Maintain
the PostgreSQL advisory lock, the streamed upload, and verification before
retention deletes only matching backups.

Use a dedicated private bucket and the runtime variables `BACKUP_S3_ENDPOINT`,
`BACKUP_S3_BUCKET`, `BACKUP_S3_ACCESS_KEY_ID`, `BACKUP_S3_SECRET_ACCESS_KEY`,
and optional `BACKUP_S3_REGION` and `BACKUP_S3_PREFIX`. Keep the feature inert
when required variables are missing. Keep credentials and database connection
strings out of logs, responses and run history.
