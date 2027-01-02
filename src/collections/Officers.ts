import type { Access, CollectionAfterDeleteHook, CollectionConfig, Field, FieldAccess } from 'payload'

import { murojaatYashirin } from '@/admin/access'
import { G } from '@/admin/groups'
import { faylOchir } from '@/lib/fayl-egasiz'
import { FUQAROLIK } from '@/lib/guvohnoma/daraja'
import { LAVOZIMLAR } from '@/lib/guvohnoma/lavozim'
import { JINS } from '@/lib/shaxs'

/** Ro‘yxatni REST orqali faqat admin o‘qiydi; operator panelda ko‘radi */
const royxat: Access = ({ req: { user } }) => user?.role === 'admin'
/** Tasdiqlash, muddat va guvohnoma maydonlari faqat administratorda; operator ichki izoh yozadi */
const admin: FieldAccess = ({ req: { user } }) => user?.role === 'admin'
const qulf = (f: Field): Field =>
  'fields' in f ? ({ ...f, fields: f.fields.map(qulf) } as Field) : ({ ...f, access: { ...('access' in f ? f.access : {}), update: admin } } as Field)

/**
 * Yoshlar yetakchisi va koordinatorlarning guvohnoma arizalari. Guvohnoma faqat administrator tasdiqlagach beriladi
 * (lib/boshqaruv/officer-actions.ts). Fakultet va yo‘nalish koordinatorining arizasini avval OTT yetakchisi ko‘radi.
 */
/** O‘chirilgan guvohnoma bergan yosh imtiyozi a’zolikda qolib ketmaydi. Yozuv o‘chgani tranzaksiya yopilgach ko‘rinadi */
const muddatMosla: CollectionAfterDeleteHook = ({ doc }) => void setTimeout(async () => (await import('@/lib/guvohnoma/saylangan')).azolikMuddatiniMosla(doc.tgChat), 1500)

export const Officers: CollectionConfig = {
  slug: 'officers',
  labels: { singular: 'Yetakchi yoki koordinator arizasi', plural: 'Yetakchi va koordinatorlar' },
  admin: {
    group: G.murojaatlar,
    hidden: murojaatYashirin,
    useAsTitle: 'name',
    defaultColumns: ['name', 'post', 'place', 'status', 'createdAt'],
    description: 'Tasdiqlash va bekor qilish boshqaruv panelidagi “Yetakchi va koordinatorlar” bo‘limida bajariladi.',
  },
  defaultSort: '-createdAt',
  access: {
    read: royxat,
    create: () => false, // faqat server action orqali (overrideAccess)
    update: () => false, // faqat panel amallari (lib/boshqaruv/officer-actions.ts)
    delete: ({ req: { user } }) => user?.role === 'admin',
  },
  hooks: { afterDelete: [faylOchir('membership-photos', 'photo'), faylOchir('membership-photos', 'pagePhoto'), muddatMosla] },
  fields: [
    ...(
      [
        {
          name: 'status',
          label: 'Holati',
          type: 'select',
          required: true,
          defaultValue: 'yangi',
          admin: { readOnly: true },
          options: [
            { label: 'Kengash tasdig‘ini kutmoqda', value: 'yangi' },
            { label: 'OTT yetakchisi tasdig‘ini kutmoqda', value: 'tavsiya' },
            { label: 'Guvohnoma berildi', value: 'qabul' },
            { label: 'Rad etildi', value: 'rad' },
          ],
        },
        {
          name: 'leaderReview',
          label: 'OTT yetakchisining javobi',
          type: 'select',
          admin: { readOnly: true },
          options: [
            { label: 'Tasdiqladi', value: 'ha' },
            { label: 'Rad etdi', value: 'yoq' },
          ],
        },
        { name: 'leaderReviewAt', label: 'Yetakchi javob bergan vaqt', type: 'date', admin: { readOnly: true } },
        {
          name: 'leaderNote',
          label: 'Yetakchining rad etish sababi',
          type: 'text',
          admin: { readOnly: true },
        },
        { name: 'post', label: 'Faoliyat turi', type: 'select', required: true, options: LAVOZIMLAR.map((l) => ({ label: l.t, value: l.v })) },
        { name: 'name', label: 'Familiya, ism, otasining ismi', type: 'text', required: true },
        {
          type: 'row',
          fields: [
            { name: 'lastName', label: 'Familiyasi', type: 'text', required: true },
            { name: 'firstName', label: 'Ismi', type: 'text', required: true },
            { name: 'patronymic', label: 'Otasining ismi', type: 'text' },
          ],
        },
        {
          type: 'row',
          fields: [
            { name: 'gender', label: 'Jinsi', type: 'select', options: JINS.map((x) => ({ label: x.t, value: x.v })) },
            { name: 'birthDate', label: 'Tug‘ilgan sanasi', type: 'text', maxLength: 10 }, // “YYYY-MM-DD”: egasi botda yozadi (tgchat/tugilgan-sana.ts)
            { name: 'birthRegion', label: 'Tug‘ilgan viloyati', type: 'text' },
            { name: 'birthDistrict', label: 'Tug‘ilgan tumani yoki shahri', type: 'text' },
            { name: 'citizenship', label: 'Fuqaroligi', type: 'select', options: FUQAROLIK.map((f) => ({ label: f.t, value: f.v })) },
          ],
        },
        {
          type: 'row',
          fields: [
            { name: 'phone', label: 'Telefon', type: 'text', required: true },
            { name: 'email', label: 'Elektron pochta', type: 'email' },
          ],
        },
        { name: 'place', label: 'Oliy ta’lim tashkiloti', type: 'text', required: true, index: true },
        { name: 'unit', label: 'Fakulteti, yo‘nalishi yoki hududiy guruhi', type: 'text' },
        // “YYYY-MM-DD” satri: vaqt mintaqasi sababli kun siljimasin
        { name: 'appointedAt', label: 'Saylangan sana', type: 'text', required: true, maxLength: 10 },
        { name: 'direction', label: 'Yo‘nalishi', type: 'text' },
        { name: 'faculty', label: 'Fakulteti', type: 'text' },
        { name: 'major', label: 'Ta’lim yo‘nalishi', type: 'text' },
        { name: 'course', label: 'Kursi', type: 'text' },
        { name: 'publish', label: 'Yoshlar kengashi sahifasida ko‘rsatish', type: 'checkbox', defaultValue: false },
        { name: 'photo', label: 'Surat', type: 'upload', relationTo: 'membership-photos' },
        // yetakchi ism yoki familiyadagi imlo xatosini tuzatgan bo‘lsa — Kengash oxirgi marta ko‘rgan ism { lastName, firstName }; bo‘sh — hozirgi ism tasdiqlangan (yetakchi/tuzatish.ts)
        { name: 'tasdiqIsm', type: 'json', admin: { hidden: true }, access: { read: () => false, update: () => false } },
        { name: 'pagePhoto', label: 'Yoshlar kengashi sahifasidagi surat', type: 'upload', relationTo: 'membership-photos' },
        { name: 'tgChat', label: 'Telegram', type: 'relationship', relationTo: 'tg-chats', index: true, admin: { readOnly: true } },
        {
          type: 'row',
          fields: [
            { name: 'certNo', label: 'Guvohnoma raqami', type: 'text', unique: true, admin: { readOnly: true } },
            { name: 'certIssuedAt', label: 'Berilgan sana', type: 'text', admin: { readOnly: true } },
            { name: 'certValidUntil', label: 'Amal qilish muddati', type: 'text', admin: { readOnly: true } },
            { name: 'certRevokedAt', label: 'Bekor qilingan vaqti', type: 'date', admin: { readOnly: true } },
          ],
        },
        // kalit egasi yetakchi nomidan koordinatorlarga javob bera oladi — operatorga ko‘rsatilmaydi
        { name: 'certToken', type: 'text', unique: true, access: { read: admin }, admin: { hidden: true } },
        { name: 'certCode', type: 'text', unique: true, admin: { hidden: true } },
        // yetakchi kabineti: parolning scrypt xeshi hech bir API orqali o‘qilmaydi
        { name: 'kabinetHash', type: 'text', access: { read: () => false }, admin: { hidden: true } },
        { name: 'kabinetSecret', type: 'text', access: { read: () => false }, admin: { hidden: true } }, // ishlatilmaydi: 2027-01-01 dan parolning faqat xeshi saqlanadi
        { name: 'kabinetOzi', type: 'checkbox', defaultValue: false, admin: { hidden: true } }, // parolni yetakchining o‘zi qo‘ygan
        { name: 'kabinetXato', type: 'number', defaultValue: 0, admin: { hidden: true } }, // oxirgi sutkadagi xato urinishlar
        { name: 'kabinetXatoAt', type: 'date', admin: { hidden: true } },
        { name: 'kabinetAt', type: 'date', admin: { hidden: true } },
        { name: 'muallif', type: 'checkbox', defaultValue: false, admin: { hidden: true } }, // yetakchi ruxsat bergan: kabinetda faqat material tayyorlaydi
        { name: 'kabinetVer', type: 'number', defaultValue: 0, access: { read: () => false }, admin: { hidden: true } }, // “Chiqish” bosilganda oshadi: hamma ochiq sessiyalar yopiladi
      ] as Field[]
    ).map(qulf),
    { name: 'note', label: 'Ichki izoh (faqat xodimlar uchun)', type: 'textarea' },
  ],
  timestamps: true,
}
