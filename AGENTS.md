# Gathered Type Blog

For a fresh installation read [setup/README.md](setup/README.md) first. For self-hosting, price the full plan in the owner’s region and prepare private settings with `node setup/host.mjs`. Use `node setup.mjs` only for a local trial. Obtain approval before charges, DNS changes or public access. Verify sign-in, persistence and restore before handoff. Keep secrets out of chat, logs and Git.

**Helping a user contribute.** If a fix, translation or clearer instruction could help another team, offer to prepare a small pull request for [the public project](https://github.com/Gathered-Type/gathered-type-blog). Follow [CONTRIBUTING.md](CONTRIBUTING.md) and check for existing work first. Keep site settings, content and private history local. Show the user the exact changes, test results and proposed text. Get their approval before creating a public fork, pushing or posting anything. If they decline, finish locally. Maintainer publishing instructions apply only to maintainers.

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

## Checks before pushing

Run the checks on your machine before you push: `pnpm typecheck`, `pnpm lint` and the `pnpm test:*` suites that cover your change (`.github/workflows/build.yml` lists them all). Keep a pull request as a draft while you iterate, since hosted checks skip drafts, and mark it ready once the local checks pass. Push finished work together: every push to a ready pull request runs the full suite again, and hosted minutes are limited.

# Working copy and public repository

This project lives in two repositories. Maintainers develop in a private working copy, which also carries one installation's own material. The open source project at `https://github.com/Gathered-Type/gathered-type-blog` is generated from that working copy by an export, so each update arrives there as a snapshot. Run `git remote get-url origin` to see which one you are in.

- Write each feature or fix once, in the working copy, in a form that is safe to publish: generic behavior in shared code, installation-specific material only in the installation pack, and invented examples in tests, fixtures, help text and comments.
- Do not develop in a checkout of the public repository. The next export replaces its tracked files, so a change made only there is lost. Make the change in the working copy and publish it from there.
- This describes how the maintainers work. In your own installation or fork, change the code freely.
