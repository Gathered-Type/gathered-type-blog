import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_site_settings_ai_summary_mode" AS ENUM('manual', 'automatic');
  ALTER TABLE "site_settings" ADD COLUMN "ai_search_language" varchar;
  ALTER TABLE "site_settings" ADD COLUMN "ai_summary_mode" "enum_site_settings_ai_summary_mode";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "site_settings" DROP COLUMN "ai_search_language";
  ALTER TABLE "site_settings" DROP COLUMN "ai_summary_mode";
  DROP TYPE "public"."enum_site_settings_ai_summary_mode";`)
}
