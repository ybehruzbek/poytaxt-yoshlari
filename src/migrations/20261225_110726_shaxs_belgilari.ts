import { OTTLAR } from '../config/ottlar'
import { jinsTaxmin } from '../lib/shaxs'
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_memberships_gender" AS ENUM('erkak', 'ayol');
  CREATE TYPE "public"."enum_memberships_band" AS ENUM('talaba', 'oquvchi', 'ishlaydi');
  CREATE TYPE "public"."enum_volunteers_gender" AS ENUM('erkak', 'ayol');
  CREATE TYPE "public"."enum_volunteers_band" AS ENUM('talaba', 'oquvchi', 'ishlaydi');
  ALTER TABLE "memberships" ADD COLUMN "gender" "enum_memberships_gender";
  ALTER TABLE "memberships" ADD COLUMN "band" "enum_memberships_band";
  ALTER TABLE "memberships" ADD COLUMN "region" varchar;
  ALTER TABLE "volunteers" ADD COLUMN "gender" "enum_volunteers_gender";
  ALTER TABLE "volunteers" ADD COLUMN "band" "enum_volunteers_band";
  ALTER TABLE "volunteers" ADD COLUMN "region" varchar;
  CREATE INDEX "memberships_gender_idx" ON "memberships" USING btree ("gender");
  CREATE INDEX "memberships_band_idx" ON "memberships" USING btree ("band");
  CREATE INDEX "volunteers_gender_idx" ON "volunteers" USING btree ("gender");
  CREATE INDEX "volunteers_band_idx" ON "volunteers" USING btree ("band");`)
  await toldir(db)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "memberships_gender_idx";
  DROP INDEX "memberships_band_idx";
  DROP INDEX "volunteers_gender_idx";
  DROP INDEX "volunteers_band_idx";
  ALTER TABLE "memberships" DROP COLUMN "gender";
  ALTER TABLE "memberships" DROP COLUMN "band";
  ALTER TABLE "memberships" DROP COLUMN "region";
  ALTER TABLE "volunteers" DROP COLUMN "gender";
  ALTER TABLE "volunteers" DROP COLUMN "band";
  ALTER TABLE "volunteers" DROP COLUMN "region";
  DROP TYPE "public"."enum_memberships_gender";
  DROP TYPE "public"."enum_memberships_band";
  DROP TYPE "public"."enum_volunteers_gender";
  DROP TYPE "public"."enum_volunteers_band";`)
}

/**
 * Avvalgi arizalar taxminan to‘ldiriladi: jinsi — otasining ismi yoki familiyadan, bandligi va hududi — o‘qish joyi OTTlar
 * ro‘yxatida bo‘lsa. Aniqlanmaganlari bo‘sh qoladi, xodim boshqaruv panelida belgilaydi.
 */
async function toldir(db: MigrateUpArgs['db']) {
  const cms = (await db.execute(sql`SELECT DISTINCT "otm" AS n FROM "otts_locales" WHERE "otm" IS NOT NULL`)).rows.map((r) => String(r.n))
  const hududlar = OTTLAR.map((h, i) => ({ hudud: h.hudud, ott: i === 0 ? [...h.ott, ...cms] : h.ott }))
  for (const t of ['memberships', 'volunteers']) {
    const j = sql.identifier(t)
    const ism = (await db.execute(sql`SELECT "id", "name" FROM ${j} WHERE "gender" IS NULL`)).rows as { id: number; name: string }[]
    for (const g of ['erkak', 'ayol']) {
      const ids = ism.filter((x) => jinsTaxmin(x.name) === g).map((x) => x.id)
      if (ids.length) await db.execute(sql`UPDATE ${j} SET "gender" = ${sql.raw(`'${g}'`)} WHERE "id" IN (${sql.join(ids.map((x) => sql`${x}`), sql`, `)})`)
    }
    for (const h of hududlar)
      if (h.ott.length)
        await db.execute(sql`UPDATE ${j} SET "band" = 'talaba', "region" = ${h.hudud} WHERE "band" IS NULL AND "place" IN (${sql.join(h.ott.map((x) => sql`${x}`), sql`, `)})`)
  }
}
