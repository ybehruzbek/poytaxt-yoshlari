import type { CollectionConfig } from 'payload'

import { maxfiySarlavha } from '@/lib/fayl-egasiz'

const yopiq = { read: () => false, create: () => false, update: () => false, delete: () => false }
const tanlov = (l: readonly string[]) => l.map((v) => ({ label: v, value: v }))

/**
 * Talabalar tuzilmalari inventarizatsiyasi va reyestri: klub, to‘garak, uyushma, talabalar kengashi va boshqalar (lib/tuzilma).
 * MAXFIY: faqat server kodi. Saytda faqat ro‘yxatdan o‘tganining ochiq ma’lumoti ko‘rinadi.
 */
export const StudentOrgs: CollectionConfig = {
  slug: 'student-orgs',
  admin: { hidden: true },
  access: yopiq,
  fields: [
    { name: 'status', type: 'select', required: true, defaultValue: 'yetakchida', index: true, options: tanlov(['yetakchida', 'kengashda', 'tuzatish', 'qabul', 'rad', 'bekor']) },
    { name: 'name', type: 'text', required: true },
    { name: 'kalit', type: 'text', index: true }, // nomning soddalashgan ko‘rinishi: o‘xshash tuzilmani topish uchun
    { name: 'kind', type: 'text', required: true },
    { name: 'direction', type: 'text', required: true },
    { name: 'direction2', type: 'text' }, // ikkinchi yo‘nalishi
    { name: 'scope', type: 'select', required: true, defaultValue: 'ott', options: tanlov(['ott', 'otlararo', 'shahar']) },
    { name: 'place', type: 'text', index: true }, // scope=shahar bo‘lsa bo‘sh
    { name: 'logo', type: 'upload', relationTo: 'org-logos' },
    { name: 'goal', type: 'textarea', required: true },
    { name: 'works', type: 'json', required: true }, // oxirgi ishlari: nima, qachon, necha kishi, havolasi (tur.ts, Ish)
    { name: 'results', type: 'textarea' }, // yutuq va natijalari
    { name: 'often', type: 'text' }, // qanchalik tez-tez yig‘iladi
    { name: 'founded', type: 'number', required: true },
    { name: 'founder', type: 'text' }, // kim asos solgan
    { name: 'history', type: 'textarea' }, // qanday boshlangani
    { name: 'official', type: 'text' }, // universitet rasman tan olganmi (RASMIY)
    { name: 'total', type: 'number' }, // jami a’zolar
    { name: 'girls', type: 'number' },
    { name: 'plan', type: 'textarea' }, // yaqin oylardagi rejasi
    { name: 'problem', type: 'textarea' }, // qiynalayotgan masalasi: faqat yetakchi va Kengashga
    { name: 'headStudy', type: 'text' }, // rahbar qayerda o‘qiydi yoki ishlaydi
    { name: 'size', type: 'number', required: true }, // arizada aytilgan faol a’zolar soni
    { name: 'telegram', type: 'text' },
    { name: 'instagram', type: 'text' },
    { name: 'needs', type: 'json' }, // Kengashdan kerakli yordam turlari
    { name: 'head', type: 'relationship', relationTo: 'tg-chats', index: true },
    { name: 'headName', type: 'text', required: true },
    { name: 'headBirthDate', type: 'text', maxLength: 10 }, // a’zo bo‘lmagan rahbar o‘zi yozadi
    { name: 'headBirthRegion', type: 'text' },
    { name: 'headBirthDistrict', type: 'text' },
    { name: 'headPhone', type: 'text' }, // Ittifoq a’zosi bo‘lmagan rahbar o‘zi yozadi
    { name: 'headRole', type: 'text', required: true },
    { name: 'headSince', type: 'number' },
    { name: 'headAbout', type: 'textarea' }, // rahbar o‘zi haqida
    { name: 'headPublic', type: 'checkbox', defaultValue: false }, // ismi, surati va o‘zi haqidagi matn saytda ko‘rinishiga rozilik
    { name: 'team', type: 'json' }, // boshqaruv tarkibi: [{ n: ismi, v: vazifasi, t: telefoni (faqat yetakchi va Kengashga), och: ismi saytda ko‘rinadi }]
    { name: 'meet', type: 'text' }, // mashg‘ulot kuni va vaqti
    { name: 'meetPlace', type: 'text' },
    { name: 'join', type: 'textarea' }, // qanday qo‘shiladi
    { name: 'gives', type: 'textarea' }, // qatnashganlar nimaga ega bo‘ladi, har biri alohida qatorda
    { name: 'leaderName', type: 'text' },
    { name: 'leaderView', type: 'text' }, // yetakchi xulosasi: haqiqatan ishlayaptimi (tur.ts, XULOSA)
    { name: 'leaderNote', type: 'textarea' },
    { name: 'leaderAt', type: 'date' },
    { name: 'reason', type: 'textarea' }, // qaytarish, rad etish yoki chiqarish sababi
    { name: 'decidedBy', type: 'text' },
    { name: 'decidedAt', type: 'date' },
    { name: 'certNo', type: 'text', unique: true },
    { name: 'certIssuedAt', type: 'date' },
    { name: 'certToken', type: 'text', required: true, unique: true },
    { name: 'certCode', type: 'text', required: true, unique: true },
  ],
}

/** Tuzilma logotipi: server tayyorlagan PNG, faqat ro‘yxatdan o‘tgan tuzilmaniki ochiq manzilda beriladi (api/tuzilma) */
export const OrgLogos: CollectionConfig = {
  slug: 'org-logos',
  admin: { hidden: true },
  access: yopiq,
  fields: [],
  upload: { staticDir: 'private-uploads/tuzilma-logotiplari', mimeTypes: ['image/png'], modifyResponseHeaders: maxfiySarlavha },
}

/** Tuzilma yangiliklari: rahbar yozadi, yoshlar yetakchisi yoki Kengash tasdiqlagach saytdagi sahifasida chiqadi */
export const StudentOrgNews: CollectionConfig = {
  slug: 'student-org-news',
  admin: { hidden: true },
  access: yopiq,
  fields: [
    { name: 'org', type: 'relationship', relationTo: 'student-orgs', required: true, index: true },
    { name: 'status', type: 'select', required: true, defaultValue: 'kutmoqda', index: true, options: tanlov(['kutmoqda', 'qabul', 'rad']) },
    { name: 'title', type: 'text', required: true },
    { name: 'text', type: 'textarea', required: true },
    { name: 'day', type: 'text', required: true }, // qachon bo‘lgani, YYYY-MM-DD
    { name: 'link', type: 'text' },
    { name: 'reason', type: 'text' },
    { name: 'decidedBy', type: 'text' },
    { name: 'decidedAt', type: 'date' },
  ],
}

/** Yangilik suratlari: server tayyorlagan WEBP, tasdiqlangan yangilikniki ochiq manzilda beriladi (api/tuzilma/rasm) */
export const StudentOrgPhotos: CollectionConfig = {
  slug: 'student-org-photos',
  admin: { hidden: true },
  access: yopiq,
  fields: [{ name: 'news', type: 'relationship', relationTo: 'student-org-news', required: true, index: true }],
  upload: { staticDir: 'private-uploads/tuzilma-suratlari', mimeTypes: ['image/webp'], modifyResponseHeaders: maxfiySarlavha },
}

/**
 * Taklif qilingan rahbarlar: avvalgi xatlovda (Toshkent Hub) yozilgan, nomi tahrirdan o‘tgan tuzilmalar. Rahbar kabinetga kirganda shakl shu
 * ma’lumot bilan ochiladi. Arizaning o‘zi emas: rahbar tekshirib yubormaguncha reyestrga ta’sir qilmaydi.
 */
export const StudentOrgInvites: CollectionConfig = {
  slug: 'student-org-invites',
  admin: { hidden: true },
  access: yopiq,
  fields: [
    { name: 'tg', type: 'text', required: true, index: true }, // rahbarning Telegram raqami (tg_chats.chat_id)
    { name: 'hubNo', type: 'text' },
    { name: 'name', type: 'text', required: true },
    { name: 'kind', type: 'text' },
    { name: 'direction', type: 'text' },
    { name: 'place', type: 'text' },
    { name: 'founded', type: 'number' },
    { name: 'size', type: 'number' },
    { name: 'person', type: 'text' },
    { name: 'role', type: 'text' },
    { name: 'username', type: 'text' },
    { name: 'javob', type: 'select', index: true, options: tanlov(['ariza', 'ishlamaydi', 'rahbar_emas']) }, // bo‘sh — hali javob bermagan
    { name: 'javobAt', type: 'date' },
    { name: 'org', type: 'relationship', relationTo: 'student-orgs' },
    // tashkilot yoshlar yetakchisining xatlov javobi (tur.ts, XATLOV): rahbar savolnomani to‘ldirmasa ham belgilanadi
    { name: 'yetakchiJavob', type: 'text' },
    { name: 'yetakchiIsmi', type: 'text' },
    { name: 'yetakchiAt', type: 'date' },
  ],
}
