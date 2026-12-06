import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  CREATE TYPE "public"."enum_database_backup_runs_status" AS ENUM('running', 'succeeded', 'failed');
  CREATE TYPE "public"."enum_database_backup_runs_trigger" AS ENUM('manual', 'scheduled');
  CREATE TYPE "public"."enum_database_backups_frequency" AS ENUM('off', 'daily', 'weekly', 'monthly');
  CREATE TABLE "database_backup_runs" (
    "id" serial PRIMARY KEY NOT NULL,
    "status" "enum_database_backup_runs_status" NOT NULL,
    "trigger" "enum_database_backup_runs_trigger" NOT NULL,
    "finished_at" timestamp(3) with time zone,
    "size_bytes" numeric,
    "error" varchar,
    "warning" varchar,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "database_backups" (
    "id" serial PRIMARY KEY NOT NULL,
    "frequency" "enum_database_backups_frequency" DEFAULT 'monthly' NOT NULL,
    "retention" numeric DEFAULT 12 NOT NULL,
    "updated_at" timestamp(3) with time zone,
    "created_at" timestamp(3) with time zone
  );

  CREATE INDEX "database_backup_runs_updated_at_idx" ON "database_backup_runs" USING btree ("updated_at");
  CREATE INDEX "database_backup_runs_created_at_idx" ON "database_backup_runs" USING btree ("created_at");
  CREATE INDEX "status_trigger_createdAt_idx" ON "database_backup_runs" USING btree ("status","trigger","created_at");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  DROP TABLE "database_backup_runs";
  DROP TABLE "database_backups";
  DROP TYPE "public"."enum_database_backup_runs_status";
  DROP TYPE "public"."enum_database_backup_runs_trigger";
  DROP TYPE "public"."enum_database_backups_frequency";`)
}
