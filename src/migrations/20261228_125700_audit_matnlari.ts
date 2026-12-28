import { type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/** Audit (2026-12-28): bazadagi matn tuzatishlari. Faqat aynan eski qiymat almashadi, xodim o‘zgartirgan matnga tegilmaydi */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql.raw(String.raw`
-- Audit (2026-12-28), 6-matn: bazadagi matn tuzatishlari. Faqat aynan eski qiymat almashtiriladi: xodim matnni
-- o‘zgartirgan bo‘lsa, unga tegilmaydi; qayta ishga tushirilsa 0 qator o‘zgaradi. Slug va havolalarga tegilmaydi.
-- updated_at o‘zgarmaydi. Yangilik va loyihalarda oxirgi versiya ham tuzatiladi (muharrir shu nusxani ochadi).
CREATE TEMP TABLE matn_tuzat (id serial PRIMARY KEY, jadval text, ustun text, eski text, yangi text, soni int DEFAULT 0) ON COMMIT DROP;

-- 1) To‘liq qiymat bo‘yicha
INSERT INTO matn_tuzat (jadval, ustun, eski, yangi) VALUES
  ('aloqa_law_terms_locales', 't', 'ičida ariza va shikoyatlar kelib tushgan kundan boshlab ko‘rib chiqiladi', 'ichida ariza va shikoyatlar kelib tushgan kundan boshlab ko‘rib chiqiladi'),
  ('faqs_a_locales', 't', '“Jismoniy va yuridik shaxslarning murojaatlari to‘g‘risida”gi Qonunning 28-moddasiga ko‘ra ariza va shikoyatlar kelib tushgan kundan boshlab 15 kun ičida, qo‘shimcha tekshirish yoki hujjatlar talab etilsa, bir oygacha muddatda ko‘rib chiqiladi. Takliflar bir oygacha muddatda ko‘rib chiqiladi.', '“Jismoniy va yuridik shaxslarning murojaatlari to‘g‘risida”gi Qonunning 28-moddasiga ko‘ra ariza va shikoyatlar kelib tushgan kundan boshlab 15 kun ichida, qo‘shimcha tekshirish yoki hujjatlar talab etilsa, bir oygacha muddatda ko‘rib chiqiladi. Takliflar bir oygacha muddatda ko‘rib chiqiladi.'),
  ('partners_locales', 'name', 'O‘zbekiston Respublikasi Ički ishlar vazirligi', 'O‘zbekiston Respublikasi Ichki ishlar vazirligi'),
  ('media_locales', 'alt', 'O‘zbekiston Respublikasi Ički ishlar vazirligi', 'O‘zbekiston Respublikasi Ichki ishlar vazirligi'),
  ('partners_locales', 'name', 'Qoshilmaslik harakati yoshlar tashkiloti', 'Qo‘shilmaslik harakati yoshlar tashkiloti'),
  ('media_locales', 'alt', 'Qoshilmaslik harakati yoshlar tashkiloti', 'Qo‘shilmaslik harakati yoshlar tashkiloti'),
  ('partners_locales', 'what', 'Qoshilmaslik harakatiga a’zo davlatlar yoshlari bilan muloqot, xalqaro yoshlar tadbirlarida ishtirok etish yo‘nalishida hamkorlik qilinadi.', 'Qo‘shilmaslik harakatiga a’zo davlatlar yoshlari bilan muloqot, xalqaro yoshlar tadbirlarida ishtirok etish yo‘nalishida hamkorlik qilinadi.'),
  ('partners_locales', 'what', 'Kombinatdagi yosh ishchi va mutaxassislarning kasbiy rivojlanishi, ijtimoiy faolligi va bosh vaqtini mazmunli tashkil etish yo‘nalishlarida hamkorlik qilinadi.', 'Kombinatdagi yosh ishchi va mutaxassislarning kasbiy rivojlanishi, ijtimoiy faolligi va bo‘sh vaqtini mazmunli tashkil etish yo‘nalishlarida hamkorlik qilinadi.'),
  ('partners_locales', 'name', 'O‘zbekiston Milliy axborot agentligi (UzA)', 'O‘zbekiston Milliy axborot agentligi (O‘zA)'),
  ('media_locales', 'alt', 'O‘zbekiston Milliy axborot agentligi (UzA)', 'O‘zbekiston Milliy axborot agentligi (O‘zA)'),
  ('departments_tasks_locales', 't', 'Yillik byudjet va xarajatlar smetasi loyihalarini tayyorlaydi, ijrosini ta’minlaydi', 'Yillik budjet va xarajatlar smetasi loyihalarini tayyorlaydi, ijrosini ta’minlaydi'),
  ('departments_tasks_locales', 't', 'Byudjetdan tashqari mablag‘lar jalb qilish imkoniyatlarini izlaydi', 'Budjetdan tashqari mablag‘lar jalb qilish imkoniyatlarini izlaydi'),
  ('staff_duties_locales', 't', 'Byudjet va smeta loyihalarini shakllantiradi, pul mablag‘larining to‘g‘ri sarflanishini nazorat qiladi', 'Budjet va smeta loyihalarini shakllantiradi, pul mablag‘larining to‘g‘ri sarflanishini nazorat qiladi'),
  ('ittifoq_sahifa_locales', 'structure_council_d', 'Qurultoylar oralig‘ida Ittifoqqa rahbarlik qiladi: Qurultoy qarorlari ijrosini ta’minlaydi, yillik ish reja va byudjetni tasdiqlaydi.', 'Qurultoylar oralig‘ida Ittifoqqa rahbarlik qiladi: Qurultoy qarorlari ijrosini ta’minlaydi, yillik ish reja va budjetni tasdiqlaydi.'),
  ('ittifoq_sahifa_locales', 'structure_audit_d', 'Ittifoqning markaziy nazorat organi: byudjet ijrosi va moliyaviy-xo‘jalik faoliyatini tekshiradi.', 'Ittifoqning markaziy nazorat organi: budjet ijrosi va moliyaviy-xo‘jalik faoliyatini tekshiradi.'),
  ('markaziy_kengash_bodies_items_locales', 't', 'Hududiy kengashlar byudjetlarini ko‘rib chiqadi', 'Hududiy kengashlar budjetlarini ko‘rib chiqadi'),
  ('markaziy_kengash_bodies_items_locales', 't', 'Byudjet ijrosi va moliyaviy-xo‘jalik faoliyatini tekshiradi', 'Budjet ijrosi va moliyaviy-xo‘jalik faoliyatini tekshiradi'),
  ('markaziy_kengash_powers_locales', 't', 'Ittifoqning umumlashtirilgan byudjetini tasdiqlaydi va ijrosini nazorat qiladi', 'Ittifoqning umumlashtirilgan budjetini tasdiqlaydi va ijrosini nazorat qiladi'),
  ('ittifoq_sahifa_orgs_ngos_locales', 'd', 'Imkoniyati cheklangan yoshlar va bolalarga teng imkoniyatlar yaratadi, ularga huquqiy, psixologik va pedagogik yordam ko‘rsatadi.', 'Nogironligi bo‘lgan yoshlar va bolalarga teng imkoniyatlar yaratadi, ularga huquqiy, psixologik va pedagogik yordam ko‘rsatadi.'),
  ('bosh_sahifa_cta_steps_locales', 'd', 'Javob telefon yoki elektron pochta orqali beriladi', 'Javob Telegram, telefon yoki elektron pochta orqali beriladi'),
  ('azolik_sahifa_after_locales', 't', 'Ariza Kengashda ro‘yxatga olinadi va siz ko‘rsatgan o‘qish yoki ish joyidagi Ittifoq boshlang‘ich tashkilotiga yuboriladi.', 'Ariza Kengashda ro‘yxatga olinadi va Siz ko‘rsatgan o‘qish yoki ish joyidagi Ittifoq boshlang‘ich tashkilotiga yuboriladi.'),
  ('azolik_sahifa_after_locales', 't', 'Qabul qilinganligi haqidagi qaror siz ko‘rsatgan telefon yoki elektron pochta orqali ma’lum qilinadi.', 'Qabul qilinganligi haqidagi qaror Siz ko‘rsatgan telefon yoki elektron pochta orqali ma’lum qilinadi.'),
  ('volontyorlik_sahifa_quiz_locales', 'q', 'Qaysi ish sizga ko‘proq yoqadi?', 'Qaysi ish Sizga ko‘proq yoqadi?'),
  ('volontyorlik_sahifa_steps_locales', 'd', 'Sahifadagi shakl orqali yo‘nalish va bandlik vaqtini ko‘rsatib ariza yuboriladi.', 'Sahifadagi shaklda Telegram hisobi tasdiqlanadi, shaxsiy ma’lumotlar, yo‘nalish va bandlik vaqti ko‘rsatiladi, 3×4 surat yuklanadi.'),
  ('contests_locales', 'cycle', 'Ariza 2026-yil 18-noyabr soat 18:00gacha Telegram-bot orqali', '2026-yilda ariza 18-noyabrgacha qabul qilingan; navbatdagi muddat tashkilotchi tomonidan e’lon qilinadi'),
  ('azolik_sahifa_steps_locales', 't', 'A’zolik hisobga olinadi', 'Bosqich oshiriladi'),
  ('azolik_sahifa_steps_locales', 'd', 'Ariza yuborilishi bilan a’zolik guvohnomasi shaxsiy sahifada ochiladi va Telegramga yuboriladi.', 'Ariza qabul qilingach, a’zolik guvohnomasi shaxsiy sahifada ochiladi va Telegramga yuboriladi. Guvohnoma olgan shaxs Ittifoqning to‘liq a’zosi hisoblanadi.'),
  ('azolik_sahifa_steps_locales', 'd', 'O‘qish yoki ish joyidagi boshlang‘ich tashkilot Ustavga muvofiq a’zolikka qabul qilish va a’zolikdan chiqarish masalalarini ko‘rib chiqadi.', 'Faol, Tashabbuskor va Peshqadam bosqichlari a’zoning arizasi asosida Kengash qarori bilan beriladi.'),
  ('azolik_sahifa_after_locales', 't', 'Ariza Kengashda ro‘yxatga olinadi va Siz ko‘rsatgan o‘qish yoki ish joyidagi Ittifoq boshlang‘ich tashkilotiga yuboriladi.', 'Ariza qabul qilingach, a’zolik guvohnomasi beriladi. Ma’lumotlarni qo‘shimcha tekshirish zarur bo‘lsa, natija Telegram orqali ma’lum qilinadi.'),
  ('azolik_sahifa_after_locales', 't', 'Ariza boshlang‘ich tashkilotning Umumiy yig‘ilishida (Kengash yig‘ilishida) ko‘rib chiqiladi (Ustavning 4.4-bandi).', 'Guvohnoma olgan shaxs Ittifoqning to‘liq a’zosi hisoblanadi.'),
  ('azolik_sahifa_after_locales', 't', 'Qabul qilinganligi haqidagi qaror Siz ko‘rsatgan telefon yoki elektron pochta orqali ma’lum qilinadi.', 'Keyingi bosqichlar (Faol, Tashabbuskor, Peshqadam) a’zoning arizasi asosida Kengash qarori bilan beriladi.'),
  ('faqs_a_locales', 't', 'Ariza o‘qish yoki ish joyidagi Ittifoq boshlang‘ich tashkilotiga taqdim etiladi.', 'Ariza saytdagi “A’zo bo‘lish” sahifasida to‘ldiriladi va Telegram hisobi tasdiqlanadi.'),
  ('faqs_li_locales', 't', 'Arizani boshlang‘ich tashkilotning Umumiy yig‘ilishi yoki, Kengash shakllantirilgan bo‘lsa, boshlang‘ich tashkilot Kengashi ko‘rib chiqadi.', 'Ariza qabul qilingach, a’zolik guvohnomasi elektron shaklda beriladi va arizachi Ittifoqning to‘liq a’zosi hisoblanadi.'),
  ('faqs_li_locales', 't', 'Qabul qilish to‘g‘risidagi qaror yakuniy hisoblanadi, yuqori organlar tasdig‘i talab qilinmaydi.', 'Ma’lumotlarni qo‘shimcha tekshirish zarur bo‘lsa, natija Telegram orqali ma’lum qilinadi.'),
  ('faqs_li_locales', 't', 'Boshlang‘ich tashkilot aniqlanmagan hollarda ariza saytdagi “A’zo bo‘lish” shakli orqali Kengashga yuborilishi mumkin.', 'Faol, Tashabbuskor va Peshqadam bosqichlari a’zoning arizasi asosida Kengash qarori bilan beriladi.'),
  ('faqs_li_locales', 't', 'harbiy xizmatdan keyin kontrakt asosida o‘qiyotgan talabalar uchun kontrakt summasining 35 foizini to‘lab berish;', 'muddatli harbiy xizmatni o‘tab, qo‘mondonlik tavsiyanomasini olgan va kontrakt asosida o‘qiyotgan talabalar uchun kontrakt summasining 35 foizini to‘lab berish;'),
  ('bosh_sahifa_benefits_roles_items_locales', 't', 'Muddatli harbiy xizmatni o‘tab, to‘lov-kontrakt asosida o‘qiyotgan talabalar uchun kontrakt summasining 35 foizini to‘lab berish', 'Muddatli harbiy xizmatni o‘tab, qo‘mondonlik tavsiyanomasini olgan va to‘lov-kontrakt asosida o‘qiyotgan talabalar uchun kontrakt summasining 35 foizini to‘lab berish'),
  ('natijalar_years_items_locales', 'text', 'Faol a’zo bo‘lgan 387 nafar talabaga kontrakt summasining 35 foizi — 1 mlrd 497 mln 762 ming so‘m miqdoridagi sertifikat topshirildi.', '387 nafar talabaga kontrakt summasining 35 foizi — 1 mlrd 497 mln 762 ming so‘m miqdoridagi sertifikat topshirildi.'),
  ('ittifoq_sahifa_join_steps_locales', 'd', 'A’zolikka qabul qilinish uchun o‘qish yoki ish joyidagi Ittifoq boshlang‘ich tashkilotiga tegishli mazmundagi ariza taqdim etiladi.', 'A’zolikka qabul qilinish uchun saytdagi “A’zo bo‘lish” sahifasida ariza to‘ldiriladi va Telegram hisobi tasdiqlanadi.'),
  ('ittifoq_sahifa_join_steps_locales', 't', 'Boshlang‘ich tashkilotda ko‘rib chiqish', 'A’zolik guvohnomasi'),
  ('ittifoq_sahifa_join_steps_locales', 'd', 'A’zolikka qabul qilish boshlang‘ich tashkilotning Umumiy yig‘ilishi, Kengash shakllantirilgan bo‘lsa — boshlang‘ich tashkilot Kengashining yig‘ilishi tomonidan amalga oshiriladi.', 'Ariza qabul qilingach, a’zolik guvohnomasi elektron shaklda beriladi. Guvohnoma olgan shaxs Ittifoqning to‘liq a’zosi hisoblanadi.'),
  ('ittifoq_sahifa_join_steps_locales', 't', 'Qaror yakuniy hisoblanadi', 'A’zolik bosqichlari'),
  ('ittifoq_sahifa_join_steps_locales', 'd', 'Boshlang‘ich tashkilotning qabul qilish to‘g‘risidagi qarori yakuniy hisoblanadi va Ittifoqning yuqori organlari tomonidan tasdiqlanish talab qilinmaydi.', 'Faol, Tashabbuskor va Peshqadam bosqichlari a’zoning arizasi asosida Kengash qarori bilan beriladi.'),
  ('ittifoq_sahifa_locales', 'join_cta_d', 'Ariza o‘qish yoki ish joyidagi Ittifoq boshlang‘ich tashkilotiga taqdim etiladi. Arizani saytda onlayn yuborish ham mumkin: Kengash uni tegishli boshlang‘ich tashkilotga yetkazadi.', 'Ariza saytda onlayn to‘ldiriladi, a’zolik guvohnomasi elektron shaklda beriladi.');

DO $$
DECLARE r record; n int;
BEGIN
  FOR r IN SELECT * FROM matn_tuzat ORDER BY id LOOP
    EXECUTE format('UPDATE %I SET %I = $1 WHERE "_locale" = ''uz'' AND %I = $2', r.jadval, r.ustun, r.ustun) USING r.yangi, r.eski;
    GET DIAGNOSTICS n = ROW_COUNT;
    UPDATE matn_tuzat SET soni = n WHERE id = r.id;
  END LOOP;
END $$;

-- 2) Uzun matn ichidagi aniq parcha: loyiha tavsifi, yangilik sarlavhasi, qisqa va to‘liq matni
CREATE TEMP TABLE parcha_tuzat (id serial PRIMARY KEY, jadval text, ustun text, eski text, yangi text, soni int DEFAULT 0) ON COMMIT DROP;
INSERT INTO parcha_tuzat (jadval, ustun, eski, yangi)
SELECT 'projects', 'description', 'Muddatli harbiy xizmatni o‘tab, to‘lov-kontrakt asosida o‘qiyotgan', 'Muddatli harbiy xizmatni o‘tab, qo‘mondonlik tavsiyanomasini olgan va to‘lov-kontrakt asosida o‘qiyotgan'
UNION ALL
SELECT 'projects', 'description', 'Respublika turniri Oliy ta’lim, fan va innovatsiyalar vazirligi,', 'Respublika turniri Ta’lim va ilm-fan vazirligi,'
UNION ALL
SELECT 'news', u.ustun, p.eski, p.yangi FROM (VALUES ('title'), ('excerpt'), ('content')) u(ustun), (VALUES
  ('İqtisodiyot', 'Iqtisodiyot'), ('İshtirok', 'Ishtirok'), ('Qurilısh', 'Qurilish'), ('qurilısh', 'qurilish'), ('mablag‘ı', 'mablag‘i'),
  ('"Intellektual olimpiada – 2026"da', '“Intellektual olimpiada – 2026”da'),
  ('yo‘nalishtagi', 'yo‘nalishdagi'), ('kafolati Konstitusiya hisoblanadi', 'kafolati Konstitutsiya hisoblanadi'),
  ('g‘oyasini targib qiluvchi', 'g‘oyasini targ‘ib qiluvchi'), ('mexanizmlari atrofida boldi.', 'mexanizmlari atrofida bo‘ldi.'),
  ('yo‘naliishlar belgilandi', 'yo‘nalishlar belgilandi'), ('Toifalangan ob’ektlarni', 'Toifalangan obyektlarni')) p(eski, yangi);

DO $$
DECLARE r record; n int; m int; tur text;
BEGIN
  FOR r IN SELECT * FROM parcha_tuzat ORDER BY id LOOP
    tur := CASE WHEN r.ustun = 'content' THEN 'jsonb' ELSE 'varchar' END;
    EXECUTE format('UPDATE %I SET %I = replace(%I::text, $1, $2)::%s WHERE "_locale" = ''uz'' AND strpos(%I::text, $1) > 0', r.jadval || '_locales', r.ustun, r.ustun, tur, r.ustun) USING r.eski, r.yangi;
    GET DIAGNOSTICS n = ROW_COUNT;
    EXECUTE format('UPDATE %I l SET %I = replace(l.%I::text, $1, $2)::%s FROM %I v WHERE v."id" = l."_parent_id" AND v."latest" AND l."_locale" = ''uz'' AND strpos(l.%I::text, $1) > 0',
      '_' || r.jadval || '_v_locales', 'version_' || r.ustun, 'version_' || r.ustun, tur, '_' || r.jadval || '_v', 'version_' || r.ustun) USING r.eski, r.yangi;
    GET DIAGNOSTICS m = ROW_COUNT;
    UPDATE parcha_tuzat SET soni = n + m WHERE id = r.id;
  END LOOP;
END $$;

-- Rasmiy pochta bitta: info@yoshkent.uz
DELETE FROM "aloqa_emails" WHERE "v" = 'poytaxtyoshlari.yi@gmail.com' AND EXISTS (SELECT 1 FROM "aloqa_emails" WHERE "v" = 'info@yoshkent.uz');
UPDATE "aloqa_socials" SET "handle" = '@poytaxtyoshlari_yi' WHERE "handle" = '@Poytaxtyoshlari_yi';
-- Namunaviy raqam haqiqiy telefon o‘rnida turmasin
UPDATE "otts" SET "leader_phone" = NULL WHERE "leader_phone" = '+998 71 123-45-67';
-- Ustavdagi band havolasi faqat Ustav talabi yozilgan qadamda qoladi
UPDATE "ittifoq_sahifa_join_steps" s SET "band" = NULL FROM "ittifoq_sahifa_join_steps_locales" l WHERE l."_parent_id" = s."id" AND l."_locale" = 'uz' AND l."t" IN ('A’zolik guvohnomasi', 'A’zolik bosqichlari');
UPDATE "azolik_sahifa_steps" s SET "band" = NULL FROM "azolik_sahifa_steps_locales" l WHERE l."_parent_id" = s."id" AND l."_locale" = 'uz' AND l."t" = 'Bosqich oshiriladi';
`))
}

/** Matnlar orqaga qaytarilmaydi */
export async function down(): Promise<void> {}
