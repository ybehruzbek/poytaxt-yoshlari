import type { Access, CollectionConfig } from 'payload'
import { murojaatYashirin } from '@/admin/access'
import { G } from '@/admin/groups'
import { faylOchir } from '@/lib/fayl-egasiz'
import { VOL_DARAJA } from '@/lib/guvohnoma/volontyor-daraja'
import { BAND, JINS } from '@/lib/shaxs'

/** Ro‘yxatni REST orqali faqat admin o‘qiydi; operator panelda ko‘radi */
const admin: Access = ({ req: { user } }) => user?.role === 'admin'

/** Faqat server amallari yozadi (overrideAccess): API orqali guvohnoma yoki soatni o‘zgartirib bo‘lmaydi */
const YOPIQ = { update: () => false }

/**
 * Saytdagi “Volontyorlik” sahifasi şakli orqali kelgan arizalar.
 * “Volontyorlik faoliyati töğrisida”gi Qonun (ÖRQ–585), 12-modda: 16 yoşdan, favqulodda vaziyatlar yönalişida 18 yoşdan.
 */
export const Volunteers: CollectionConfig = {
  slug: 'volunteers',
  labels: { singular: 'Volontyorlik arizasi', plural: 'Volontyorlik arizalari' },
  admin: {
    group: G.murojaatlar,
    hidden: murojaatYashirin,
    useAsTitle: 'name',
    defaultColumns: ['name', 'dirs', 'status', 'createdAt'],
  },
  defaultSort: '-createdAt',
  access: {
    read: admin,
    create: () => false, // faqat server action orqali (overrideAccess)
    update: () => false, // faqat panel amallari (lib/boshqaruv)
    delete: ({ req: { user } }) => user?.role === 'admin',
  },
  hooks: { afterDelete: [faylOchir('membership-photos', 'photo')] },
  fields: [
    {
      name: 'status',
      label: 'Holati',
      type: 'select',
      required: true,
      defaultValue: 'yangi',
      options: [
        { label: 'Yangi', value: 'yangi' },
        { label: 'Takroriy (shu raqamdan boshqa ariza yoki guvohnoma bor)', value: 'takror' },
        { label: 'Suhbatga taklif qilindi', value: 'suhbat' },
        { label: 'Volontyorlar ro‘yxatiga kiritildi', value: 'qabul' },
        { label: 'Rad etildi', value: 'rad' },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'name', label: 'Familiya, ism, otasining ismi', type: 'text', required: true },
        { name: 'birthYear', label: 'Tug‘ilgan yili', type: 'number', required: true },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'phone', label: 'Telefon', type: 'text', required: true },
        { name: 'place', label: 'O‘qish yoki ish joyi', type: 'text', required: true },
      ],
    },
    { type: 'row', fields: [
      { name: 'gender', label: 'Jinsi', type: 'select', index: true, options: JINS.map((x) => ({ label: x.t, value: x.v })) },
      { name: 'band', label: 'O‘qishi yoki ishi', type: 'select', index: true, options: BAND.map((x) => ({ label: x.t, value: x.v })) },
      { name: 'region', label: 'Hudud', type: 'text' },
    ] },
    { name: 'dirs', label: 'Yo‘nalishlar', type: 'text', required: true },
    { name: 'time', label: 'Bandlik vaqti', type: 'text' },
    { name: 'about', label: 'Tajriba va qiziqishlar', type: 'textarea' },
    { name: 'tgChat', label: 'Telegram', type: 'relationship', relationTo: 'tg-chats', index: true, admin: { readOnly: true } },
    { name: 'invitedAt', label: 'Qabul xabari yuborilgan', type: 'date', admin: { readOnly: true } },
    {
      type: 'collapsible',
      label: 'Volontyor guvohnomasi',
      admin: { description: 'Guvohnoma ariza qabul qilinganda beriladi. Daraja, soatlar va bekor qilish boshqaruv panelidan o‘zgartiriladi.' },
      fields: [
        { type: 'row', fields: [
          { name: 'lastName', label: 'Familiyasi', type: 'text' },
          { name: 'firstName', label: 'Ismi', type: 'text' },
          { name: 'patronymic', label: 'Otasining ismi', type: 'text' },
        ] },
        { type: 'row', fields: [
          { name: 'birthDate', label: 'Tug‘ilgan sanasi', type: 'text', maxLength: 10 },
          { name: 'birthRegion', label: 'Tug‘ilgan viloyati', type: 'text' },
          { name: 'birthDistrict', label: 'Tug‘ilgan tumani yoki shahri', type: 'text' },
          { name: 'photo', label: 'Surat', type: 'upload', relationTo: 'membership-photos' },
        ] },
        { type: 'row', fields: [
          { name: 'level', label: 'Darajasi', type: 'select', defaultValue: 'volontyor', access: { update: ({ req: { user } }) => user?.role === 'admin' }, options: VOL_DARAJA.map((d) => ({ label: d.t, value: d.v })) },
          { name: 'direction', label: 'Asosiy yo‘nalishi', type: 'text' },
          { name: 'team', label: 'Jamoasi', type: 'text', maxLength: 60 },
        ] },
        { type: 'row', fields: [
          { name: 'certNo', label: 'Guvohnoma raqami', type: 'text', unique: true, access: YOPIQ, admin: { readOnly: true } },
          { name: 'certIssuedAt', label: 'Berilgan sana', type: 'text', access: YOPIQ, admin: { readOnly: true } },
          { name: 'certValidUntil', label: 'Amal qilish muddati', type: 'text', access: YOPIQ, admin: { readOnly: true } },
          { name: 'certRevokedAt', label: 'Bekor qilingan vaqti', type: 'date', access: YOPIQ, admin: { readOnly: true } },
        ] },
        { name: 'certToken', type: 'text', unique: true, access: YOPIQ, admin: { hidden: true } },
        { name: 'certCode', type: 'text', unique: true, access: YOPIQ, admin: { hidden: true } },
        {
          name: 'hours',
          label: 'Tasdiqlangan soatlar',
          type: 'array',
          access: YOPIQ,
          admin: { readOnly: true },
          fields: [
            { name: 'date', label: 'Sana', type: 'text', required: true, maxLength: 10 },
            { name: 'title', label: 'Tadbir', type: 'text', required: true, maxLength: 160 },
            { name: 'task', label: 'Vazifasi', type: 'text', maxLength: 160 },
            { name: 'hours', label: 'Soat', type: 'number', required: true, min: 0.5, max: 24 },
            { name: 'by', label: 'Kim tasdiqladi', type: 'text' },
          ],
        },
      ],
    },
    { name: 'note', label: 'Ichki izoh (faqat xodimlar uchun)', type: 'textarea' },
  ],
  timestamps: true,
}
