import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/** Bosqichga arizani endi Kengash ochadi: saytdagi matnlar. Panelda o‘zgartirilgan matnga tegilmaydi */
const ALMASH = [
  ['azolik_sahifa_steps_locales', 'd', 'Faol, Tashabbuskor va Peshqadam bosqichlari a’zoning arizasi asosida Kengash qarori bilan beriladi.', 'Shartini bajargan a’zoga Kengash Faol, Tashabbuskor va Peshqadam bosqichlariga arizani ochadi. Bosqich Kengash qarori bilan beriladi.'],
  ['azolik_sahifa_after_locales', 't', 'Keyingi bosqichlar (Faol, Tashabbuskor, Peshqadam) a’zoning arizasi asosida Kengash qarori bilan beriladi.', 'Keyingi bosqichlar (Faol, Tashabbuskor, Peshqadam) shartini bajargan a’zoga Kengash arizani ochadi. Bosqich Kengash qarori bilan beriladi.'],
  ['faqs_li_locales', 't', 'Faol, Tashabbuskor va Peshqadam bosqichlari a’zoning arizasi asosida Kengash qarori bilan beriladi.', 'Shartini bajargan a’zoga Kengash Faol, Tashabbuskor va Peshqadam bosqichlariga arizani ochadi. Bosqich Kengash qarori bilan beriladi.'],
  ['faqs_locales', 'oxiri', 'Shart bajarilgach, ariza yuborasiz: Telegram botimizga /bosqich deb yozing, “Bosqichga ariza berish” tugmasini bosing va ochilgan guvohnoma sahifangizdagi “Keyingi bosqichga ariza” shaklini to‘ldiring. Bosqich Kengash qarori bilan beriladi.', 'Arizani o‘zingiz boshlashingiz shart emas: tadbirlardagi ishtirokingiz davomat orqali hisoblanadi. Shart bajarilganda Kengash Sizga arizani ochadi va Telegram orqali xabar beradi. Nechta tadbiringiz hisobga olinganini botda /bosqich deb yozib ko‘rasiz.'],
  ['faqs_a_locales', 't', 'Shartni bajargach, qayta ariza yuborishingiz mumkin.', 'Shart bajarilganda Kengash Sizga arizani qayta ochadi.'],
] as const

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "memberships" ADD COLUMN "level_at" timestamp(3) with time zone;
  ALTER TABLE "memberships" ADD COLUMN "level_allow" varchar;
  ALTER TABLE "memberships" ADD COLUMN "level_allow_at" timestamp(3) with time zone;
  ALTER TABLE "memberships" ADD COLUMN "level_allow_by" varchar;`)
  // yuqori bosqich qachon berilgani: “Peshqadam” uchun bir yil shu kundan sanaladi
  await db.execute(sql`UPDATE "memberships" m SET "level_at" = COALESCE(
      (SELECT max(q."updated_at") FROM "level_requests" q WHERE q."member_id" = m."id" AND q."status"::text = 'qabul' AND q."level"::text = m."level"::text),
      (SELECT max(j."created_at") FROM "xodim_jurnali" j WHERE j."tur" = 'memberships' AND j."yozuv" = m."id" AND j."amal" LIKE 'Bosqich berildi:%'))
    WHERE COALESCE(m."level"::text, 'azo') <> 'azo'`)
  for (const [jadval, ustun, eski, yangi] of ALMASH) await db.execute(sql`UPDATE ${sql.raw(`"${jadval}"`)} SET ${sql.raw(`"${ustun}"`)} = replace(${sql.raw(`"${ustun}"`)}, ${eski}, ${yangi}) WHERE strpos(${sql.raw(`"${ustun}"`)}, ${eski}) > 0`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "memberships" DROP COLUMN "level_at";
  ALTER TABLE "memberships" DROP COLUMN "level_allow";
  ALTER TABLE "memberships" DROP COLUMN "level_allow_at";
  ALTER TABLE "memberships" DROP COLUMN "level_allow_by";`)
  for (const [jadval, ustun, eski, yangi] of ALMASH) await db.execute(sql`UPDATE ${sql.raw(`"${jadval}"`)} SET ${sql.raw(`"${ustun}"`)} = replace(${sql.raw(`"${ustun}"`)}, ${yangi}, ${eski}) WHERE strpos(${sql.raw(`"${ustun}"`)}, ${yangi}) > 0`)
}
