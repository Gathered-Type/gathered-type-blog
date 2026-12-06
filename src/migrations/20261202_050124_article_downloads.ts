import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TABLE "post_downloads" (
      "id" serial PRIMARY KEY NOT NULL,
      "post_id" integer NOT NULL,
      "file_id" integer NOT NULL,
      "label" varchar NOT NULL,
      "downloads_imported" numeric DEFAULT 0,
      "downloads_live" numeric DEFAULT 0,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      CONSTRAINT "post_downloads_post_id_posts_id_fk"
        FOREIGN KEY ("post_id") REFERENCES "posts" ("id") ON DELETE CASCADE,
      CONSTRAINT "post_downloads_file_id_media_id_fk"
        FOREIGN KEY ("file_id") REFERENCES "media" ("id") ON DELETE CASCADE
    );

    CREATE INDEX "post_downloads_post_idx" ON "post_downloads" ("post_id");
    CREATE INDEX "post_downloads_file_idx" ON "post_downloads" ("file_id");
    CREATE INDEX "post_downloads_updated_at_idx" ON "post_downloads" ("updated_at");
    CREATE INDEX "post_downloads_created_at_idx" ON "post_downloads" ("created_at");
    CREATE UNIQUE INDEX "post_file_idx" ON "post_downloads" ("post_id", "file_id");

    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "post_downloads_id" integer;
    ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_post_downloads_fk"
      FOREIGN KEY ("post_downloads_id") REFERENCES "post_downloads" ("id") ON DELETE CASCADE;
    CREATE INDEX "payload_locked_documents_rels_post_downloads_id_idx"
      ON "payload_locked_documents_rels" ("post_downloads_id");
  `)

}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "post_downloads_id";
    DROP TABLE "post_downloads";
  `)
}
