# Set up your Gathered Type Blog

Start with a fresh clone, your publication name, and the language your readers use. Blog works on its own with PostgreSQL and filesystem media.

| App | Fresh checkout | Setup guide |
| --- | --- | --- |
| Blog | [Gathered-Type/gathered-type-blog](https://github.com/Gathered-Type/gathered-type-blog) | This guide |
| Daily Devotional | [Gathered-Type/gathered-type-daily-devotional](https://github.com/Gathered-Type/gathered-type-daily-devotional) | `docs/daily-devotional-setup.md` in Daily Devotional |
| Shop | [Gathered-Type/gathered-type-shop](https://github.com/Gathered-Type/gathered-type-shop) | README in Shop |
| Marketing | [Gathered-Type/gathered-type-marketing](https://github.com/Gathered-Type/gathered-type-marketing) | README in Marketing |
| Insights | [Gathered-Type/gathered-type-insights](https://github.com/Gathered-Type/gathered-type-insights) | README in Insights |
| Video Studio | [Gathered-Type/gathered-type-video-studio](https://github.com/Gathered-Type/gathered-type-video-studio) | README in Video Studio |
| Planner (Sastra) | [Gathered-Type/sastra](https://github.com/Gathered-Type/sastra) | README in Sastra |

Use the [suite language guide](suite-languages.md) when setting up more than one app.

## Give your coding agent this prompt

> Follow this guide to install Gathered Type Blog in this checkout. Set up a fresh local database, select free loopback ports, generate a local Payload secret, and start with filesystem media and no integrations. Ask me for our site name and the reader, editorial content, and admin languages. Verify the homepage, admin and health endpoints. Open the first-admin screen so I can enter my credentials in the browser. Show me where to add our own logo, articles and pages. Tell me which services are running and how to stop and restart them.

## Start locally

Use the Node.js version range in [package.json](../package.json), pnpm 10.32.1, Docker Compose v2, and OpenSSL. The initial install downloads the dependencies and PostgreSQL image. Web fonts are served from the checkout.

Run these commands at the repository root. If you already have an environment file, confirm it points to your local database and disable any external integrations you do not want.

```sh
if [ ! -e .env ]; then
  (
    umask 077
    local_payload_secret="$(openssl rand -hex 32)" &&
      sed "s/^PAYLOAD_SECRET=.*/PAYLOAD_SECRET=${local_payload_secret}/" .env.example > .env
  )
fi
docker compose up -d --wait postgres
pnpm install --frozen-lockfile
pnpm generate:types
pnpm generate:importmap
pnpm dev --hostname 127.0.0.1
```

Open http://localhost:3051/admin and create your first administrator. In development, Payload creates the schema when it connects. Compose stores data in `.postgres-data/`, and Payload keeps uploads in `.local/media/`.

If PostgreSQL port 5432 is in use, change the loopback port in `docker-compose.yml` and match it in `DATABASE_URI`. If app port 3051 is in use, update `PORT` and `NEXT_PUBLIC_SERVER_URL` and start with an explicit port, for example `PORT=3052 pnpm dev --hostname 127.0.0.1`. Stop development with Ctrl+C in the app terminal and `docker compose stop postgres`.

## Add your identity and content

1. In **Settings → Site Settings**, save your site name and tagline. Set a six-digit hex accent color and upload your logo. After setting a custom name, leaving the logo blank gives you a text masthead.
2. In **Settings → Homepage Settings**, add your headline and description. Assign featured articles after publishing them.
3. In **Settings → Main Navigation** and **Settings → Footer Settings**, add links, a description, and your social accounts.
4. In **Posts** or **Pages**, create your content. Upload your images through **Media** and supply alt text.

See [localization](localization.md) for reader, authored content, and editor languages. Rebuild after changing public environment settings.

## Verify the install

```sh
curl -fsS http://localhost:3051/healthz/
curl -fsS http://localhost:3051/readyz/
curl -fsSL -o /dev/null http://localhost:3051/
curl -fsSL -o /dev/null http://localhost:3051/admin
```

Both health endpoints should return HTTP 200. The readiness endpoint checks PostgreSQL. The homepage begins with an empty article list. If you see an existing account or content, verify which database the app is using.

For a production-mode check, use a separate fresh PostgreSQL database. Run `pnpm migrate`, `pnpm check:schema`, `pnpm build`, and then `pnpm start` with the same environment. For hosting, use a unique secret, persistent media, and your own HTTPS origin at build time and runtime. Keep database and media files private. The production build reads from its configured database during prerendering.

## Build the public container

Set `DATABASE_URI` to a disposable PostgreSQL database the builder can reach,
and set `PAYLOAD_SECRET` to a build-only secret. Pass both as BuildKit secrets.

```sh
docker build \
  --secret id=db_uri,env=DATABASE_URI \
  --secret id=payload_secret,env=PAYLOAD_SECRET \
  .
```

The public Dockerfile uses frontend 1.10 to mount those secrets directly in
the migration and build step. Configure the service's own database URI and
Payload secret at runtime.

## Optional integrations

- **Books** use `STRAPI_BASE_URL` and `STRAPI_BOOKS_TOKEN` for your Strapi catalog. When the catalog is disconnected the resource pages have no records. For signup-gated downloads, configure the `NEXT_PUBLIC_DOWNLOAD_*` variables and use the same campaign and consent version in Gathered Type Marketing. The blog calls the marketing relay at `/_gathered-type/public/campaigns/<campaign>`.
- **Newsletter** uses your Ghost publication and Turnstile. See [Ghost newsletter setup](ghost-newsletter.md). **Comments** accept reader submissions only when you configure Turnstile.
- **Scheduled posts** require a job runner. Generate `PAYLOAD_JOBS_RUN_TOKEN` with `openssl rand -hex 32` and schedule `pnpm jobs:run` against the running app.
- **S3, analytics, cache purge, AI, and social posting** are optional. Use [the environment template](../.env.example) to identify the settings for each service.

## Installation-specific defaults

Use Site Settings for an editor-managed identity. To override deployment
defaults, create `site-overrides.json` at the checkout root and include only
the settings you change from the [bundled defaults](../src/site-pack/defaults.json).
Omitted object fields keep their defaults. Arrays replace the bundled list.
The build still prepares the bundled logos, fonts and social artwork.
Place custom assets under `public/` at the root or in a subdirectory, and
use their URL paths in the overrides. For example, set `masthead` to
`"/custom-logo.svg"` for `public/custom-logo.svg`. Choose filenames that
differ from the bundled assets. Docker copies these custom files into the
image when they are present in the build context.

For example, this uses a fixed UTC−05:00 editorial clock.

```json
{
  "editorialTimeZone": "Etc/GMT+5",
  "editorialTimeZoneLabel": "UTC−05:00",
  "editorialUtcOffsetHours": -5
}
```

Set those three fields together so the dashboard clock and evergreen scheduler
agree. The evergreen scheduler uses a fixed offset. The bundled clock is UTC
and new campaign windows default to 08:00–20:00. Set
`editorialWindowStartHour` and `editorialWindowEndHour` to prefill different
hours for new campaigns. PostgreSQL retains its schema defaults and existing
campaigns keep their stored hours. The scheduled list uses the server's locale when
`scheduledDateLocale` is null.

Keep the JSON file with your deployment configuration. It is Git-ignored and
must be in the Docker build context before running the usual build command.
Rebuild after editing it. Next.js and the Payload CLI use the same settings,
and Docker includes the file for runtime job commands. Keep secrets in the
deployment environment.

## Database backups

Administrators can open **Settings → Database Backups** to choose Off, Daily,
Weekly, or Monthly (default), keep 1–365 archives (default 12), see recent
results, or select **Back up now**. The scheduled check runs with the existing
`pnpm jobs:run` task and its `PAYLOAD_JOBS_RUN_TOKEN`. Keep that task enabled on
the usual cadence. Only the HTTP-based `pnpm jobs:run` script schedules backups.
A failed scheduled run waits six hours before the next
scheduled attempt. A manual backup can run during that wait or with the
schedule set to Off.

### Configure a private bucket

1. Create a dedicated backup bucket in Cloudflare R2 or another S3-compatible
   provider. In R2, leave the public development URL disabled and leave custom
   domains disconnected. Use a bucket separate from media and uploads.
2. In R2, under **Manage API Tokens**, create an **Object Read & Write** token
   scoped to this bucket only. The app needs to write, inspect, list and delete
   backups. Save the Access Key ID and Secret Access Key in your host’s runtime
   secret settings. [Cloudflare R2 setup](https://developers.cloudflare.com/r2/get-started/s3/)
3. Set these runtime variables and restart the app. The first four are required.
   Without them the scheduler skips backups and **Back up now** is disabled.

   | Variable | Value |
   | --- | --- |
   | `BACKUP_S3_ENDPOINT` | S3 API endpoint, for example `https://<account-id>.r2.cloudflarestorage.com` |
   | `BACKUP_S3_BUCKET` | Dedicated private backup bucket |
   | `BACKUP_S3_ACCESS_KEY_ID` | Backup bucket access key ID |
   | `BACKUP_S3_SECRET_ACCESS_KEY` | Backup bucket secret access key |
   | `BACKUP_S3_REGION` | Optional. Defaults to `auto` for R2 |
   | `BACKUP_S3_PREFIX` | Optional. Defaults to `gathered-type-blog`. Use a dedicated prefix per database and environment, with no leading or trailing slash |

R2 [bucket lock rules](https://developers.cloudflare.com/r2/buckets/bucket-locks/)
can prevent a compromised app from deleting recent backups. Choose a lock
window that works with your schedule and retention. If a lock prevents the app
from pruning an older archive, the completed backup shows a retention warning.
Add a bucket lifecycle rule to abort incomplete multipart uploads after one day
so a stopped app cannot leave uploaded parts in storage.

The Docker runtime includes PostgreSQL **16** client tools. If your
server is newer, rebuild with `--build-arg PG_CLIENT_VERSION=<server-major>`.
For a non-Docker install, put a matching or newer `pg_dump` on the app’s
`PATH`. Use a direct PostgreSQL connection or session pooling so the
database-level lock stays tied to the app connection for the whole backup.
Apply the included Payload migration with the usual `pnpm migrate` step.

### Restore a backup

1. In your private bucket, choose the archive by its UTC timestamp
   (`<prefix>/<database>-YYYYMMDDTHHMMSSZ.dump`) and download it to a protected
   directory. Backups contain your database records, including user data.
2. Use a `pg_restore` client as new as the one that made the dump. Provision a
   separate PostgreSQL server or a new empty database on a compatible server.
   Install any PostgreSQL extensions the original database used on the target
   server. The restoring user needs permission to create the archive's objects
   and any extensions in it. Use the target connection values in these
   commands. PostgreSQL can prompt for your password or read it from a
   permission-restricted `.pgpass` file.

   ```sh
   pg_restore --list backup.dump
   createdb -h TARGET_HOST -p 5432 -U TARGET_USER --template=template0 restored_blog
   pg_restore -h TARGET_HOST -p 5432 -U TARGET_USER -d restored_blog \
     --exit-on-error --single-transaction --no-owner --no-privileges backup.dump
   ```

3. Point a test instance at the restored database. Run `pnpm migrate` and
   `pnpm check:schema` with that database and verify the admin, content and
   media links. Keep backup storage credentials unset in the test instance.
   Uploaded files live in file or object storage and need their own backup
   and restore.
4. When the restore is verified, pause writes to the old database and switch
   `DATABASE_URI` to the restored database using your normal release process.
   Keep the old database available until the replacement has been verified.
