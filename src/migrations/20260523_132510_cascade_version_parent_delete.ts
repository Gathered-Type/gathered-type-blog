import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// The version FK previously retained orphan rows with null parents after a
// document was deleted. Cascade deletes keep its version history attached
// to the lifetime of the parent document.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "_posts_v"
      DROP CONSTRAINT IF EXISTS "_posts_v_parent_id_posts_id_fk";
    ALTER TABLE "_posts_v"
      ADD CONSTRAINT "_posts_v_parent_id_posts_id_fk"
      FOREIGN KEY ("parent_id") REFERENCES "posts"("id") ON DELETE CASCADE;

    ALTER TABLE "_pages_v"
      DROP CONSTRAINT IF EXISTS "_pages_v_parent_id_pages_id_fk";
    ALTER TABLE "_pages_v"
      ADD CONSTRAINT "_pages_v_parent_id_pages_id_fk"
      FOREIGN KEY ("parent_id") REFERENCES "pages"("id") ON DELETE CASCADE;
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "_posts_v"
      DROP CONSTRAINT IF EXISTS "_posts_v_parent_id_posts_id_fk";
    ALTER TABLE "_posts_v"
      ADD CONSTRAINT "_posts_v_parent_id_posts_id_fk"
      FOREIGN KEY ("parent_id") REFERENCES "posts"("id") ON DELETE SET NULL;

    ALTER TABLE "_pages_v"
      DROP CONSTRAINT IF EXISTS "_pages_v_parent_id_pages_id_fk";
    ALTER TABLE "_pages_v"
      ADD CONSTRAINT "_pages_v_parent_id_pages_id_fk"
      FOREIGN KEY ("parent_id") REFERENCES "pages"("id") ON DELETE SET NULL;
  `)
}
