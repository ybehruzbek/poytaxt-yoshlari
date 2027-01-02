/**
 * Server ishga tushganda taymerlar yoqiladi:
 * 1) sanasi o'tgan tadbirlar e'lonlarga o'tkaziladi (faqat sayt bazasi);
 * 2) Sayt → kanal: vaqti kelgan (sanasi kelajakka qo'yilgan) yangiliklar har 2 daqiqada yuboriladi — TG_BOT_TOKEN bo'lsa;
 *    TG_POST=0 — o'chirish (avtomatik yuborish to'xtaydi, admin paneldagi qo'lda yuborish ham).
 * Kanal → sayt yo'nalishi yo'q: yangiliklar faqat admin panelda yoziladi.
 * Ishlab chiqishda faqat TG_SYNC=1 bo'lsa ishlaydi.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  // kutilmagan to‘xtash sababini topish uchun iz (lib/iz.ts)
  if (process.env.NODE_ENV === 'production') void import('./lib/iz').then((m) => m.izBoshla())
  // tashkilot materiallari: belgilangan vaqtda e’lon qilish (bot ulanmagan bo‘lsa ham ishlaydi)
  void import('./lib/material/oqim').then((m) => m.materialTaymeri())
  // talabga mos bo‘lmagani uchun olingan suratlar 30 kundan keyin butunlay o‘chiriladi
  if (process.env.NODE_ENV === 'production') void import('./lib/guvohnoma/surat-cheklov').then((m) => m.olinganSuratTaymeri())
  // yozishmalar boti (lib/tgchat): token bo‘lsa — serverda webhook, lokalda so‘rab olish
  if (process.env.TG_CHAT_BOT_TOKEN?.trim()) {
    void import('./lib/tgchat/ulash').then((m) => m.botniUla())
    // yetib bormagan avtomatik xabarlar qayta yuboriladi
    void import('./lib/tgchat/navbat').then((m) => m.navbatTaymeri())
    // bayram tabriknomalari: administrator tasdiqlagan, lekin uzilib qolgan yuborish davom etadi
    void import('./lib/tabrik/yubor').then((m) => m.tabrikTaymeri())
    // tug‘ilgan kun tabriknomasi: administrator yoqqan bo‘lsa, har kuni o‘zi boradi
    void import('./lib/tabrik/tugilgan/yubor').then((m) => m.tugilganTaymeri())
    // tug‘ilgan sanasi yo‘q yetakchi va koordinatorlardan botda so‘raladi (administrator yoqqan bo‘lsa)
    void import('./lib/tgchat/tugilgan-sana').then((m) => m.sanaTaymeri())
    // tug‘ilgan joyi yo‘q a’zo va volontyorlardan ham shunday so‘raladi
    void import('./lib/tgchat/hamma-joy').then((m) => m.joyTaymeri())
    // tadbirlar: taklif, eslatma va tadbirdan keyingi so‘rov
    void import('./lib/tadbir/xabar').then((m) => m.tadbirTaymeri())
    // xodimlar guruhi: yangi arizalar va hisobotlar (guruh ulanmagan bo‘lsa, hech narsa qilmaydi)
    void import('./lib/tgchat/xodim').then((m) => m.xodimTaymeri())
    // raqami almashgan guvohnomalar: egasiga yangisi bir marta yuboriladi (belgilangani bo‘lmasa, hech narsa qilmaydi)
    // sayt qayta ishga tushganda navbatda qolib ketgan guvohnomalar yetkaziladi
    if (process.env.NODE_ENV === 'production') void import('./lib/tgchat/yetkazish').then((m) => m.yetkazishTaymeri())
    setTimeout(() => void import('./lib/tgchat/raqam-almashdi').then(async (m) => (await m.raqamAlmashdi(), await m.dizaynAlmashdi())).catch((e) => console.error('raqam-almashdi', e)), 60_000)
  }
  if (process.env.NODE_ENV !== 'production' && process.env.TG_SYNC !== '1') return
  const { startExpireEvents, startTgPost } = await import('./lib/tg/auto')
  startExpireEvents()
  if (process.env.TG_POST !== '0' && process.env.TG_BOT_TOKEN?.trim()) startTgPost()
}
