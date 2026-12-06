import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Trim redundant image sizes to reduce the work needed to process each upload.
// Use IF EXISTS and IF NOT EXISTS so existing size columns can vary.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  DROP INDEX IF EXISTS "media_sizes_hero_md_sizes_hero_md_filename_idx";
  DROP INDEX IF EXISTS "media_sizes_article_hero_sizes_article_hero_filename_idx";
  DROP INDEX IF EXISTS "media_sizes_social_sizes_social_filename_idx";
  DROP INDEX IF EXISTS "media_sizes_body_xl_sizes_body_xl_filename_idx";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_hero_md_url";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_hero_md_width";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_hero_md_height";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_hero_md_mime_type";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_hero_md_filesize";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_hero_md_filename";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_article_hero_url";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_article_hero_width";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_article_hero_height";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_article_hero_mime_type";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_article_hero_filesize";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_article_hero_filename";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_social_url";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_social_width";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_social_height";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_social_mime_type";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_social_filesize";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_social_filename";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_body_xl_url";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_body_xl_width";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_body_xl_height";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_body_xl_mime_type";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_body_xl_filesize";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_body_xl_filename";`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_hero_md_url" varchar;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_hero_md_width" numeric;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_hero_md_height" numeric;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_hero_md_mime_type" varchar;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_hero_md_filesize" numeric;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_hero_md_filename" varchar;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_article_hero_url" varchar;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_article_hero_width" numeric;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_article_hero_height" numeric;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_article_hero_mime_type" varchar;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_article_hero_filesize" numeric;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_article_hero_filename" varchar;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_social_url" varchar;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_social_width" numeric;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_social_height" numeric;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_social_mime_type" varchar;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_social_filesize" numeric;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_social_filename" varchar;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_body_xl_url" varchar;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_body_xl_width" numeric;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_body_xl_height" numeric;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_body_xl_mime_type" varchar;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_body_xl_filesize" numeric;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_body_xl_filename" varchar;
  CREATE INDEX IF NOT EXISTS "media_sizes_hero_md_sizes_hero_md_filename_idx" ON "media" USING btree ("sizes_hero_md_filename");
  CREATE INDEX IF NOT EXISTS "media_sizes_article_hero_sizes_article_hero_filename_idx" ON "media" USING btree ("sizes_article_hero_filename");
  CREATE INDEX IF NOT EXISTS "media_sizes_social_sizes_social_filename_idx" ON "media" USING btree ("sizes_social_filename");
  CREATE INDEX IF NOT EXISTS "media_sizes_body_xl_sizes_body_xl_filename_idx" ON "media" USING btree ("sizes_body_xl_filename");`)
}
