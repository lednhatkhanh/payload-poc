import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_users_allowed_locales" AS ENUM('en', 'vi', 'ja');
  ALTER TYPE "public"."enum_users_global_roles" ADD VALUE 'global-editor' BEFORE 'global-reviewer';
  ALTER TYPE "public"."enum_users_global_roles" ADD VALUE 'global-translator';
  CREATE TABLE "users_allowed_locales" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_users_allowed_locales",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  ALTER TABLE "users_tenants_roles" ALTER COLUMN "value" SET DATA TYPE text;
  UPDATE "users_tenants_roles" SET "value" = 'reviewer' WHERE "value" = 'country-admin';
  DROP TYPE "public"."enum_users_tenants_roles";
  CREATE TYPE "public"."enum_users_tenants_roles" AS ENUM('editor', 'reviewer', 'translator');
  ALTER TABLE "users_tenants_roles" ALTER COLUMN "value" SET DATA TYPE "public"."enum_users_tenants_roles" USING "value"::"public"."enum_users_tenants_roles";
  ALTER TABLE "forms" ALTER COLUMN "published" SET DEFAULT false;
  ALTER TABLE "users_allowed_locales" ADD CONSTRAINT "users_allowed_locales_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "users_allowed_locales_order_idx" ON "users_allowed_locales" USING btree ("order");
  CREATE INDEX "users_allowed_locales_parent_idx" ON "users_allowed_locales" USING btree ("parent_id");`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "users_allowed_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "users_allowed_locales" CASCADE;
  ALTER TABLE "users_global_roles" ALTER COLUMN "value" SET DATA TYPE text;
  DELETE FROM "users_global_roles" WHERE "value" IN ('global-editor', 'global-translator');
  DROP TYPE "public"."enum_users_global_roles";
  CREATE TYPE "public"."enum_users_global_roles" AS ENUM('global-admin', 'global-reviewer');
  ALTER TABLE "users_global_roles" ALTER COLUMN "value" SET DATA TYPE "public"."enum_users_global_roles" USING "value"::"public"."enum_users_global_roles";
  ALTER TABLE "users_tenants_roles" ALTER COLUMN "value" SET DATA TYPE text;
  DELETE FROM "users_tenants_roles" WHERE "value" = 'translator';
  DROP TYPE "public"."enum_users_tenants_roles";
  CREATE TYPE "public"."enum_users_tenants_roles" AS ENUM('country-admin', 'editor', 'reviewer');
  ALTER TABLE "users_tenants_roles" ALTER COLUMN "value" SET DATA TYPE "public"."enum_users_tenants_roles" USING "value"::"public"."enum_users_tenants_roles";
  ALTER TABLE "forms" ALTER COLUMN "published" SET DEFAULT true;
  DROP TYPE "public"."enum_users_allowed_locales";`);
}
