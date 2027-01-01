import { type Access, APIError, type CollectionConfig } from 'payload'
import { ikkiTosiq, yoqilgan } from '@/lib/ikki-bosqich'
import { imloMatn } from '@/lib/imlo-hook'
import { G } from '@/admin/groups'

/** Rollar: admin — hammasi; muharrir — kontent; operator — faqat murojaatlar. */
export const ROLES = ['admin', 'muharrir', 'operator'] as const
export type Role = (typeof ROLES)[number]

/** Bot ichida, parolsiz ochilgan sessiya raqami shu bilan boshlanadi */
export const BOT_SESSIYA = 'tg-'
/** Kirmagan yoki sessiyasi noma’lum so‘rov ham cheklangan hisoblanadi */
export const botSessiyasi = (user: unknown): boolean => {
  const sid = (user as { _sid?: string } | null)?._sid
  return !sid || sid.startsWith(BOT_SESSIYA)
}
const isAdminParolli: Access = ({ req: { user } }) => user?.role === 'admin' && !botSessiyasi(user)
const isAdminOrSelf: Access = ({ req: { user } }) =>
  user?.role === 'admin' ? true : user ? { id: { equals: user.id } } : false

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Foydalanuvchi', plural: 'Foydalanuvchilar' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'role'],
    group: G.tizim,
  },
  // Asosiy to‘siq — manzil bo‘yicha: 10 daqiqada 15 ta urinish (lib/rest-himoya.ts),
  // hisob bo‘yicha sutkalik chegara esa lib/kirish-hisobi.ts da. Hisobning o‘zi faqat ko‘p manzildan terilganda yopiladi:
  // son kichik bo‘lsa, pochtani bilgan begona odam xodimning kirishini ataylab yopib turadi
  auth: { maxLoginAttempts: 500, lockTime: 15 * 60 * 1000, cookies: { secure: process.env.NODE_ENV === 'production', sameSite: 'Lax' } },
  hooks: {
    // Parol almashsa (panelda yoki pochta orqali tiklanganda) hamma sessiyalar yopiladi va Telegram uziladi: eski egalik bilan
    // panelga qaytib bo‘lmaydi. Pochta orqali tiklash yopiq (lib/rest-himoya.ts); u `originalDoc`siz
    // chaqiradi, ikki bosqichli kirish yoqilgan bo‘lsa, unga va Telegramga tegmaydi.
    // `tgQolsin` — ikki bosqichli kirishi yoqilgan xodim parolini o‘zi almashtirdi: Telegrami uzilsa, himoyasi ham o‘chib qolardi
    beforeValidate: [({ data, operation, originalDoc, context }) => (operation === 'update' && data && (data.password || !originalDoc) ? Object.assign(data, { sessions: [], ...(context.tgQolsin || (!originalDoc && yoqilgan(data)) ? {} : { tgId: null, tgName: null, tgAt: null, tgIkki: null }) }) : data)],
    // ikki bosqichli kirish yoqilgan hisobga kodsiz sessiya berilmaydi
    beforeLogin: [ikkiTosiq],
    // Birinchi yaratilgan foydalanuvchi har doim admin bo'ladi
    beforeChange: [
      async ({ data, operation, req, originalDoc }) => {
        // parol va pochta faqat panel amallari orqali almashadi: u yerda joriy parol so‘raladi (users-actions.ts)
        if (operation === 'update' && req.payloadAPI !== 'local' && (data.password || (data.email && data.email !== originalDoc?.email))) throw new APIError('Parol va pochta boshqaruv panelidagi “Mening hisobim” bo‘limida o‘zgartiriladi.', 403, null, true)
        if (operation === 'create') {
          const { totalDocs } = await req.payload.count({ collection: 'users', req })
          if (totalDocs === 0) data.role = 'admin'
        }
        return data
      },
    ],
  },
  access: {
    // eski Payload paneliga (/admin) faqat administrator kiradi — xodimlar yangi panelda (/boshqaruv) işlaydi
    admin: ({ req: { user } }) => user?.role === 'admin',
    read: isAdminOrSelf,
    create: isAdminParolli,
    update: ({ req }) => (botSessiyasi(req.user) ? false : isAdminOrSelf({ req })),
    delete: isAdminParolli,
  },
  fields: [
    { name: 'name', label: 'Ism-familiya', type: 'text', required: true, hooks: { beforeChange: [imloMatn] } },
    {
      name: 'role',
      label: 'Rol',
      type: 'select',
      required: true,
      defaultValue: 'muharrir',
      saveToJWT: true,
      options: [
        { label: 'Admin', value: 'admin' },
        { label: 'Muharrir (kontent)', value: 'muharrir' },
        { label: 'Operator (murojaatlar)', value: 'operator' },
      ],
      // Rolni faqat admin o'zgartira oladi
      access: { update: ({ req: { user } }) => user?.role === 'admin' },
    },
    // Matbuot xizmati rahbari yoki o‘rinbosari: tashkilot materiallarini e’lon qiladi va rad etadi. Muddati bo‘lsa, o‘tgach o‘zi tugaydi
    { name: 'elonVakolat', label: 'Tashkilot materiallarini e’lon qilish vakolati', type: 'checkbox', defaultValue: false, saveToJWT: false, access: { update: ({ req: { user } }) => user?.role === 'admin' } },
    { name: 'elonMuddat', label: 'Vakolat muddati (o‘rinbosar uchun)', type: 'date', access: { update: ({ req: { user } }) => user?.role === 'admin' } },
    // Panelni bot ichida ochish: xodimning Telegram hisobi. Faqat “Hisobim” bo‘limida, joriy parol va bot kodi bilan bog‘lanadi
    { name: 'tgId', type: 'text', unique: true, access: { update: () => false }, admin: { hidden: true } },
    { name: 'tgName', type: 'text', access: { update: () => false }, admin: { hidden: true } },
    { name: 'tgAt', type: 'date', access: { update: () => false }, admin: { hidden: true } },
    // botdagi ish stoli: ochiq turgan xabar raqami va kutilayotgan matn (rad sababi)
    { name: 'tgStol', type: 'json', access: { read: () => false, update: () => false }, admin: { hidden: true } },
    // botdagi sozlamalar: darhol xabar keladigan bo‘limlar va eslatma soatlari (tgchat/stol-sozlama.ts)
    { name: 'tgSozlama', type: 'json', access: { update: () => false }, admin: { hidden: true } },
    // ikki bosqichli kirish: yoqilgan vaqti va zaxira kodlar xeshi (lib/ikki-bosqich.ts). Bo‘sh bo‘lsa, o‘chirilgan
    { name: 'tgIkki', type: 'json', access: { read: () => false, update: () => false }, admin: { hidden: true } },
    { name: 'tgXabar', type: 'checkbox', defaultValue: true, access: { update: () => false }, admin: { hidden: true } },
  ],
}
