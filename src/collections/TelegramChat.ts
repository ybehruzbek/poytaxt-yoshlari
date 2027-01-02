import type { CollectionConfig } from 'payload'

/** Telegram bot orqali yozishmalar — MAXFIY: REST yopiq (aks holda bitta so‘rov bilan hammasi ko‘chirilardi), panel server kodi orqali o‘qiydi */
const yopiq = { read: () => false, create: () => false, update: () => false, delete: () => false }

/** Bot bilan suhbat boshlagan odam (“Start” bosgan) */
export const TgChats: CollectionConfig = {
  slug: 'tg-chats',
  admin: { hidden: true, useAsTitle: 'name' },
  access: yopiq,
  fields: [
    { name: 'chatId', type: 'text', required: true, unique: true }, // Telegram ID 32 bitdan katta — satr
    { name: 'username', type: 'text', index: true },
    { name: 'name', type: 'text' },
    { name: 'phone', type: 'text', index: true }, // Telegram tasdiqlagan raqam: odam uni botdagi tugma orqali yuborgan
    { name: 'blocked', type: 'checkbox', defaultValue: false },
    { name: 'blokSoni', type: 'number', defaultValue: 0 }, // bot bloklangani uchun guvohnomasi necha marta bekor qilingan: 1 — ogohlantiriladi, 2 — qayta berilmaydi (tgchat/blok.ts)
    { name: 'closed', type: 'checkbox', defaultValue: false },
    { name: 'unread', type: 'number', defaultValue: 0, index: true },
    { name: 'lastText', type: 'text' },
    { name: 'lastAt', type: 'date', index: true },
    { name: 'kutAt', type: 'date', index: true }, // odam yozgan va hali xodim javob bermagan birinchi xabar vaqti; javobdan yoki “Javob shart emas”dan keyin bo‘shaydi
    // suhbat mavzusi (lib/mavzu.ts): dastur matndan qo‘yadi; `mavzuQol` — xodim o‘zi tanlagan, shu savol tugaguncha dastur almashtirmaydi
    { name: 'mavzu', type: 'text', index: true },
    { name: 'mavzuQol', type: 'checkbox', defaultValue: false },
    { name: 'mavzuAt', type: 'date' },
    // shaxsiy kabinet: parol ixtiyoriy (faqat xeshi), sessiya versiyasi va xato urinishlar hisobi. Panel va API orqali o‘qilmaydi
    { name: 'kabinetHash', type: 'text', access: { read: () => false } },
    { name: 'kabinetVer', type: 'number', defaultValue: 0, access: { read: () => false } },
    { name: 'kabinetXato', type: 'number', defaultValue: 0, access: { read: () => false } },
    { name: 'kabinetXatoAt', type: 'date', access: { read: () => false } },
    // “Chiqish” bosilgan sessiyalar: cookie nusxasi qolgan bo‘lsa ham ochilmaydi
    { name: 'kabinetYopiq', type: 'text', access: { read: () => false } },
    // yoshlar yetakchisi bilan yozishma (lib/tgchat/yetakchim.ts): navbatdagi xabar qayerga borishi, e’londan voz kechgani
    { name: 'ytRejim', type: 'text' },
    { name: 'ytRejimAt', type: 'date' },
    { name: 'ytQoralama', type: 'textarea' }, // yetakchi botda yozgan, hali yuborilmagan e’lon
    { name: 'ytFayl', type: 'json' }, // shu e’longa biriktirilgan fayl: { id, nom, tur }
    { name: 'tuzilma', type: 'checkbox', defaultValue: false, access: { read: () => false } }, // talabalar tuzilmasini ro‘yxatdan o‘tkazmoqchi: Ittifoq a’zosi bo‘lmasa ham kabineti ochiladi
    { name: 'til', type: 'text' }, // “uz” yoki “ru”: bot va kabinet shu tilda; bo‘sh — hali tanlamagan
    { name: 'ismRu', type: 'json', access: { read: () => false } }, // guvohnomaning ruscha ko‘rinishi uchun odam tasdiqlagan kirillcha ism (guvohnoma/ism-ru.ts)
    { name: 'tadbirYoq', type: 'checkbox', defaultValue: false }, // tadbir takliflari botga kelmasin (kabinetda ko‘rinaveradi)
    { name: 'ytElonYoq', type: 'checkbox', defaultValue: false },
    // talabga mos bo‘lmagan surat necha marta olib tashlangani, o‘sha suratni qayta yuklashga urinishlar va yuklash yopilgani (guvohnoma/surat-cheklov.ts)
    { name: 'suratRad', type: 'number', defaultValue: 0, access: { read: () => false } },
    { name: 'suratUrin', type: 'number', defaultValue: 0, access: { read: () => false } },
    { name: 'suratYopiq', type: 'checkbox', defaultValue: false, access: { read: () => false } },
    // yetakchi bo‘lmagan arizachi botda faoliyat turini tanlayapti (tgchat/faoliyat.ts)
    { name: 'arizaHolat', type: 'json', access: { read: () => false } },
    // QR orqali ochiladigan sahifa: egasi yoqadi, nima ko‘rinishini tanlaydi, havolani almashtira oladi
    { name: 'pubToken', type: 'text', unique: true, access: { read: () => false } },
    { name: 'pubOn', type: 'checkbox', defaultValue: false, access: { read: () => false } },
    { name: 'pubKor', type: 'text', access: { read: () => false } },
  ],
}

export const TgMessages: CollectionConfig = {
  slug: 'tg-messages',
  admin: { hidden: true },
  access: yopiq,
  indexes: [{ fields: ['chat', 'createdAt'] }], // suhbatning oxirgi xabari
  fields: [
    { name: 'chat', type: 'relationship', relationTo: 'tg-chats', required: true, index: true },
    { name: 'dir', type: 'select', required: true, options: ['in', 'out', 'tizim'].map((v) => ({ label: v, value: v })) },
    { name: 'text', type: 'textarea' },
    { name: 'fileId', type: 'text' },
    { name: 'fileName', type: 'text' },
    { name: 'fileKind', type: 'select', options: ['rasm', 'fayl', 'ovoz', 'video'].map((v) => ({ label: v, value: v })) },
    { name: 'by', type: 'text' }, // javob bergan xodim ismi
    { name: 'key', type: 'text', unique: true }, // chat:xabar raqami — takror kelgan xabar ikki marta yozilmaydi
  ],
}

/** Saytdagi shaklda Telegram hisobini tasdiqlash: bir martalik havola va kod (kodning o‘zi saqlanmaydi, faqat xeshi) */
export const TgLinks: CollectionConfig = {
  slug: 'tg-links',
  admin: { hidden: true },
  access: { read: () => false, create: () => false, update: () => false, delete: () => false },
  fields: [
    { name: 'token', type: 'text', required: true, unique: true },
    { name: 'chat', type: 'relationship', relationTo: 'tg-chats' },
    { name: 'codeHash', type: 'text' },
    { name: 'codeAt', type: 'date' },
    { name: 'attempts', type: 'number', defaultValue: 0 },
    { name: 'verifiedAt', type: 'date' },
    { name: 'sahifa', type: 'text' }, // qaysi ariza shakli uchun (tgchat/sahifa.ts); bunday kalit bilan kabinetga kirib bo‘lmaydi
  ],
}

/** Bot ulangan yopiq guruh (hozircha bitta: volontyorlar). Havola va kod xeshi faqat server kodida o‘qiladi. */
export const TgGroups: CollectionConfig = {
  slug: 'tg-groups',
  admin: { hidden: true },
  access: { read: () => false, create: () => false, update: () => false, delete: () => false },
  fields: [
    { name: 'key', type: 'text', required: true, unique: true },
    { name: 'chatId', type: 'text' },
    { name: 'title', type: 'text' },
    { name: 'link', type: 'text' }, // so‘rov bilan kiriladigan havola
    { name: 'codeHash', type: 'text' },
    { name: 'codeAt', type: 'date' },
    { name: 'data', type: 'json' }, // xodimlar guruhi: bo‘limlar raqami va o‘chirilgan xabarlar (lib/tgchat/xodim.ts)
  ],
}

/** Xodimlar guruhiga yuborilgan xabarlar kaliti: bitta voqea ikki marta bormaydi */
export const TgNotices: CollectionConfig = {
  slug: 'tg-notices',
  admin: { hidden: true },
  access: { read: () => false, create: () => false, update: () => false, delete: () => false },
  fields: [
    { name: 'key', type: 'text', required: true, unique: true },
    // guruhga yuborilgan xabar: qaror qabul qilingach, u natija bilan yangilanadi (tgchat/guruh-belgisi.ts)
    { name: 'chat', type: 'text' },
    { name: 'msg', type: 'number' },
    { name: 'matn', type: 'textarea' },
  ],
}

/** Hali yetib bormagan avtomatik xabarlar (lib/tgchat/navbat.ts): yuborilgach yozuv o‘chiriladi */
export const TgNavbat: CollectionConfig = {
  slug: 'tg-navbat',
  admin: { hidden: true },
  access: { read: () => false, create: () => false, update: () => false, delete: () => false },
  fields: [
    { name: 'chat', type: 'relationship', relationTo: 'tg-chats', required: true, index: true },
    { name: 'matn', type: 'textarea', required: true },
    { name: 'tugmalar', type: 'json' },
    { name: 'n', type: 'number', defaultValue: 0 }, // nechta urinish bo‘lgani
    { name: 'keyin', type: 'date', index: true }, // shu vaqtdan keyin qayta uriniladi
  ],
}

/** Xodimlar uchun tayyor javoblar */
export const TgReplies: CollectionConfig = {
  slug: 'tg-replies',
  admin: { hidden: true },
  access: yopiq,
  fields: [{ name: 'text', type: 'textarea', required: true }],
}
