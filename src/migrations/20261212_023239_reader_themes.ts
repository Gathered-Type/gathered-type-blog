import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_site_settings_reader_theme" AS ENUM('journal', 'desk', 'reading-room', 'open-bible', 'notebook', 'landscape', 'clear');
  ALTER TABLE "site_settings" ADD COLUMN "reader_theme" "enum_site_settings_reader_theme";
  ALTER TABLE "site_settings" ADD COLUMN "show_featured_images" boolean DEFAULT true;
  ALTER TABLE "site_settings" ADD COLUMN "show_view_counts" boolean DEFAULT true;
  ALTER TABLE "site_settings" ADD COLUMN "show_reading_time" boolean DEFAULT true;
  ALTER TABLE "site_settings" ADD COLUMN "show_author_box" boolean DEFAULT true;
  ALTER TABLE "site_settings" ADD COLUMN "show_rankings" boolean DEFAULT true;
  ALTER TABLE "site_settings" ADD COLUMN "show_newsletter" boolean DEFAULT true;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "site_settings" DROP COLUMN "reader_theme";
  ALTER TABLE "site_settings" DROP COLUMN "show_featured_images";
  ALTER TABLE "site_settings" DROP COLUMN "show_view_counts";
  ALTER TABLE "site_settings" DROP COLUMN "show_reading_time";
  ALTER TABLE "site_settings" DROP COLUMN "show_author_box";
  ALTER TABLE "site_settings" DROP COLUMN "show_rankings";
  ALTER TABLE "site_settings" DROP COLUMN "show_newsletter";
  DROP TYPE "public"."enum_site_settings_reader_theme";`)
}
