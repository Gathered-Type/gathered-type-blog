import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "site_settings" ADD COLUMN "article_contact_url" varchar;
  ALTER TABLE "site_settings" ADD COLUMN "article_contact_link_text" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "site_settings" DROP COLUMN "article_contact_url";
  ALTER TABLE "site_settings" DROP COLUMN "article_contact_link_text";`)
}
