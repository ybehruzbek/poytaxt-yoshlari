import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/** “A’zolik” guruhidagi savol-javoblar (sayt va bot uchun). Birinchisi mavjud savolning o‘rniga yoziladi, qolganlari yangi */
const SAVOLLAR = String.raw`DO $s$
DECLARE x jsonb; f int; b text; n int; k text;
BEGIN
  FOR x IN SELECT * FROM jsonb_array_elements($j$[
 {
  "slug": "qanday-azo-bolaman",
  "o": "a1",
  "q": "Ittifoqqa qanday a’zo bo‘laman?",
  "a": [
   "“A’zo bo‘lish” sahifasini oching: https://yoshkent.uz/uz/boglanish/azo-bolish"
  ],
  "li": [
   "“Telegram orqali tasdiqlash”, so‘ng “Botni ochish” tugmasini bosing.",
   "Botda “Start”, so‘ng “Telefon raqamimni yuborish” tugmasini bosing, bot 6 xonali kod yuboradi.",
   "Saytga qaytib, kodni kiriting. Telegram kanalimizga obuna bo‘lmagan bo‘lsangiz, obuna bo‘ling.",
   "Arizani oxirigacha to‘ldirib, yuboring."
  ],
  "oxiri": "A’zolik 14–30 yoshdagilar uchun ochiq va bepul.",
  "sorash": "Qanday a’zo bo‘laman\nQanday a’zo bo‘lsam bo‘ladi\nA’zo bo‘lish tartibi qanday\nQanday qilib a’zo bo‘laman\nYoshlar ittifoqiga qanday a’zo bo‘laman\nIttifoqqa a’zo bo‘lish tartibi qanday\nA’zo bo‘lish uchun nima qilish kerak"
 },
 {
  "slug": "telegramdan-kod-kelmayapti",
  "o": "a11",
  "q": "Telegramdan kod kelmayapti, nima qilay?",
  "a": [
   "Botda “Start”, so‘ng “Telefon raqamimni yuborish” tugmasini bosganingizni tekshiring: kod shundan keyin keladi va 10 daqiqa amal qiladi.",
   "Kelmasa, saytdagi shaklda “Qaytadan boshlash” tugmasini bosing va botni qayta oching. Shunda ham kelmasa, shu haqda Telegram botimizga yozing yoki Kengashga qo‘ng‘iroq qiling: {TELEFONLAR}.",
   "Kodni hech kimga bermang."
  ],
  "li": [],
  "oxiri": "",
  "sorash": "Kod kelmayapti\nKod kelmadi\nKod kelmayapti nima qilay\nKod kelmadi nima qilay\nTelegramdan kod kelmadi\nTelegramdan kod kelmayapti\nBotdan kod kelmayapti\nTasdiqlash kodi kelmayapti\n6 xonali kod kelmayapti"
 },
 {
  "slug": "guvohnoma-qayerga-keladi",
  "o": "a12",
  "q": "Guvohnoma qayerga keladi?",
  "a": [
   "Ariza qabul qilingach, elektron guvohnoma Telegram botimiz orqali yuboriladi va shaxsiy sahifangizda ochiladi."
  ],
  "li": [],
  "oxiri": "",
  "sorash": "Guvohnomam qayerga keladi\nGuvohnoma qayerda\nGuvohnomani qayerdan olaman\nGuvohnomamni qayerdan olaman\nA’zolik guvohnomasi qayerga keladi"
 },
 {
  "slug": "guvohnoma-nima-beradi",
  "o": "a13",
  "q": "Guvohnoma menga nima beradi?",
  "a": [
   "Guvohnoma Ittifoqning to‘liq a’zosi ekaningizni tasdiqlaydi. A’zo sifatida tadbir va loyihalarda qatnashib, darajangizni oshirasiz, g‘oya va takliflaringizni bildirasiz, Ittifoqda saylash va saylanish huquqiga ega bo‘lasiz.",
   "Grant tavsiyanomasi va kontrakt yordami kabi imtiyozlarning alohida shartlari bor, ular guvohnoma bilan avtomatik berilmaydi."
  ],
  "li": [],
  "oxiri": "",
  "sorash": "Guvohnoma nima beradi\nGuvohnomaning foydasi nima\nGuvohnoma nima uchun kerak\nA’zolik guvohnomasi nima beradi"
 },
 {
  "slug": "azo-boldim-endi-nima",
  "o": "a14",
  "q": "A’zo bo‘ldim, endi nima qilaman?",
  "a": [
   "Telegram kanalimizni kuzatib boring: https://t.me/poytaxtyoshlari_yi",
   "Tadbirlarda qatnashing va ularni jamlab boring. Universitetda o‘qisangiz, universitetingiz yoshlar yetakchisi bilan bog‘laning: https://yoshkent.uz/uz/biz-haqimizda/boshlangich-tashkilotlar/oliy-talim"
  ],
  "li": [],
  "oxiri": "",
  "sorash": "A’zo bo‘ldim endi nima qilay\nA’zo bo‘lgandan keyin nima qilaman"
 },
 {
  "slug": "darajani-oshirish",
  "o": "a15",
  "q": "Darajamni qanday oshiraman?",
  "a": [
   "Darajalar ketma-ket beriladi:"
  ],
  "li": [
   "Faol: bir yil ichida Ittifoqning kamida 5 ta tadbirida qatnashish.",
   "Tashabbuskor: “Faol” bo‘lish va kamida bitta g‘oya yoki loyihani amalga oshirish.",
   "Peshqadam: kamida bir yil “Tashabbuskor” bo‘lib ishlash va yoshlarni birlashtirish."
  ],
  "oxiri": "Shart bajarilgach, ariza yuborasiz: Telegram botimizga /bosqich deb yozing, “Bosqichga ariza berish” tugmasini bosing va ochilgan guvohnoma sahifangizdagi “Keyingi bosqichga ariza” shaklini to‘ldiring. Daraja Kengash qarori bilan beriladi.",
  "sorash": "Darajani qanday oshiraman\nDarajamni qanday oshirsam bo‘ladi\nBosqichimni qanday oshiraman\nBosqichni qanday oshiraman\nFaol darajasini qanday olaman\nFaol bo‘lish uchun nima qilish kerak"
 },
 {
  "slug": "faollik-qachondan",
  "o": "a16",
  "q": "Faolligim qaysi kundan hisoblanadi?",
  "a": [
   "A’zolik guvohnomasi berilgan kundan. Shu kundan boshlab qatnashgan tadbirlaringizni jamlab boring."
  ],
  "li": [],
  "oxiri": "",
  "sorash": "Faollik qaysi kundan hisoblanadi\nFaolligim qachondan hisoblanadi\nFaollik qachondan hisoblanadi"
 },
 {
  "slug": "tadbirlar-qayerda",
  "o": "a17",
  "q": "Tadbirlar qayerda e’lon qilinadi?",
  "a": [
   "Telegram kanalimizda, “Tadbirlar” sahifasida (https://yoshkent.uz/uz/faoliyat/tadbirlar) va “E’lonlar” sahifasida (https://yoshkent.uz/uz/faoliyat/elonlar). Qatnashish shartlari har bir e’lonning o‘zida yoziladi."
  ],
  "li": [],
  "oxiri": "",
  "sorash": "Tadbirlar qayerda\nTadbirlarni qayerdan bilaman\nTadbirlar haqida qayerdan bilaman\nE’lonlar qayerda"
 },
 {
  "slug": "daraja-arizasi-rad",
  "o": "a18",
  "q": "Darajani oshirish arizam nega rad etildi?",
  "a": [
   "Ko‘pincha sabab shart hali bajarilmagani bo‘ladi. Masalan, “Faol” uchun 5 ta tadbir to‘lmagan. Aniq sabab Sizga yuborilgan xabarda yoziladi. Shartni bajargach, qayta ariza yuborishingiz mumkin."
  ],
  "li": [],
  "oxiri": "",
  "sorash": "Daraja arizam nega rad etildi\nBosqich arizam nega rad etildi\nBosqichni oshirish arizam nega rad etildi"
 },
 {
  "slug": "hududiy-koordinator",
  "o": "a19",
  "q": "Hududiy koordinator bo‘lishga ariza bersam bo‘ladimi?",
  "a": [
   "Yo‘q. Koordinatorlarni hududiy Kengash faqat amaldagi yoshlar yetakchilari orasidan tayinlaydi."
  ],
  "li": [],
  "oxiri": "",
  "sorash": "Hududiy koordinator bo‘lsam bo‘ladimi\nQanday qilib hududiy koordinator bo‘laman"
 },
 {
  "slug": "guvohnomada-xato",
  "o": "a1A",
  "q": "Guvohnomamdagi ma’lumot xato, qanday tuzataman?",
  "a": [
   "Tahrirlash uchun ariza yuboring: Telegram botimizga /kabinet deb yozing, “Kabinetga kirish” tugmasini bosing va “Ma’lumotlarim” bo‘limida “Ma’lumotni tuzatish” tugmasini bosib, to‘g‘ri ma’lumotni yozing.",
   "O‘qish yoki ish joyi va elektron pochta darhol yangilanadi. Ism, tug‘ilgan sana va jins o‘zgarsa, ariza tasdiqlangach guvohnoma yangilanadi."
  ],
  "li": [],
  "oxiri": "",
  "sorash": "Guvohnomamda xato bor\nGuvohnomada xato bor\nGuvohnomam xato\nGuvohnomadagi xatoni qanday tuzataman\nGuvohnomamdagi xatoni qanday tuzataman\nGuvohnomada ismim xato yozilgan"
 }
]$j$::jsonb) LOOP
    SELECT "id" INTO f FROM "faqs" WHERE "slug" = x->>'slug';
    IF f IS NULL THEN
      INSERT INTO "faqs" ("_order", "cat", "slug", "generate_slug", "home", "azolik") VALUES (x->>'o', 'azolik', x->>'slug', false, false, false) RETURNING "id" INTO f;
    END IF;
    UPDATE "faqs" SET "bot" = true, "sorash" = x->>'sorash', "updated_at" = now() WHERE "id" = f;
    INSERT INTO "faqs_locales" ("q", "oxiri", "_locale", "_parent_id") VALUES (x->>'q', NULLIF(x->>'oxiri', ''), 'uz', f)
      ON CONFLICT ("_locale", "_parent_id") DO UPDATE SET "q" = EXCLUDED."q", "oxiri" = EXCLUDED."oxiri";
    DELETE FROM "faqs_a" WHERE "_parent_id" = f;
    DELETE FROM "faqs_li" WHERE "_parent_id" = f;
    FOR b, n IN SELECT value, ordinality FROM jsonb_array_elements_text(x->'a') WITH ORDINALITY LOOP
      k := substr(md5(random()::text || clock_timestamp()::text), 1, 24);
      INSERT INTO "faqs_a" ("_order", "_parent_id", "id") VALUES (n, f, k);
      INSERT INTO "faqs_a_locales" ("t", "_locale", "_parent_id") VALUES (b, 'uz', k);
    END LOOP;
    FOR b, n IN SELECT value, ordinality FROM jsonb_array_elements_text(x->'li') WITH ORDINALITY LOOP
      k := substr(md5(random()::text || clock_timestamp()::text), 1, 24);
      INSERT INTO "faqs_li" ("_order", "_parent_id", "id") VALUES (n, f, k);
      INSERT INTO "faqs_li_locales" ("t", "_locale", "_parent_id") VALUES (b, 'uz', k);
    END LOOP;
  END LOOP;
END $s$;`

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "faqs" ADD COLUMN "sorash" varchar;
  ALTER TABLE "faqs" ADD COLUMN "bot" boolean;
  ALTER TABLE "faqs_locales" ADD COLUMN "oxiri" varchar;`)
  await db.execute(sql.raw(SAVOLLAR))
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "faqs" DROP COLUMN "sorash";
  ALTER TABLE "faqs" DROP COLUMN "bot";
  ALTER TABLE "faqs_locales" DROP COLUMN "oxiri";`)
}
