import type { CollectionConfig } from 'payload'

import { maxfiySarlavha } from '@/lib/fayl-egasiz'

const yopiq = { read: () => false, create: () => false, update: () => false, delete: () => false }
const tanlov = (l: readonly string[]) => l.map((v) => ({ label: v, value: v }))

/**
 * Talabalar tuzilmalari reyestri: klub, to‘garak, uyushma, talabalar kengashi va boshqalar (lib/tuzilma).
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
    { name: 'scope', type: 'select', required: true, defaultValue: 'ott', options: tanlov(['ott', 'otlararo', 'shahar']) },
    { name: 'place', type: 'text', index: true }, // scope=shahar bo‘lsa bo‘sh
    { name: 'logo', type: 'upload', relationTo: 'org-logos' },
    { name: 'goal', type: 'textarea', required: true },
    { name: 'works', type: 'textarea', required: true }, // oxirgi yildagi muhim ishlari, har biri yangi qatorda
    { name: 'founded', type: 'number', required: true },
    { name: 'size', type: 'number', required: true }, // arizada aytilgan faol a’zolar soni
    { name: 'meeting', type: 'text' },
    { name: 'open', type: 'checkbox', defaultValue: true }, // yangi a’zo qabul qiladi
    { name: 'telegram', type: 'text' },
    { name: 'instagram', type: 'text' },
    { name: 'help', type: 'textarea' }, // Kengashdan kerakli yordam
    { name: 'head', type: 'relationship', relationTo: 'tg-chats', index: true },
    { name: 'headName', type: 'text', required: true },
    { name: 'headRole', type: 'text', required: true },
    { name: 'headSince', type: 'number', required: true },
    { name: 'headPublic', type: 'checkbox', defaultValue: false }, // ismi saytda ko‘rinishiga rozilik
    { name: 'deputy', type: 'text' },
    { name: 'deputyPhone', type: 'text' },
    { name: 'leaderName', type: 'text' },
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

/** Tuzilma a’zosi yoki rahbari. Bir odam bir tuzilmada bitta yozuv; rahbar almashsa, avvalgi rahbar a’zo bo‘lib qoladi */
export const StudentOrgMembers: CollectionConfig = {
  slug: 'student-org-members',
  admin: { hidden: true },
  access: yopiq,
  fields: [
    { name: 'org', type: 'relationship', relationTo: 'student-orgs', required: true, index: true },
    { name: 'chat', type: 'relationship', relationTo: 'tg-chats', index: true },
    { name: 'key', type: 'text', required: true, unique: true }, // tuzilma:chat
    { name: 'status', type: 'select', required: true, defaultValue: 'yangi', index: true, options: tanlov(['yangi', 'qabul', 'rad', 'chiqdi']) },
    { name: 'role', type: 'select', required: true, defaultValue: 'azo', options: tanlov(['azo', 'rahbar']) },
    { name: 'lastName', type: 'text', required: true },
    { name: 'firstName', type: 'text', required: true },
    { name: 'patronymic', type: 'text' },
    { name: 'place', type: 'text' },
    { name: 'reason', type: 'text' },
    { name: 'decidedAt', type: 'date' },
    { name: 'certNo', type: 'text', unique: true },
    { name: 'certIssuedAt', type: 'date' },
    { name: 'certValidUntil', type: 'text' }, // faqat rahbarda
    { name: 'certToken', type: 'text', unique: true },
    { name: 'certCode', type: 'text', unique: true },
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
