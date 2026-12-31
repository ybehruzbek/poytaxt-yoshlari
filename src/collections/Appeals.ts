import type { Access, CollectionConfig } from 'payload'
import { murojaatYashirin } from '@/admin/access'
import { G } from '@/admin/groups'

import { IJRO_MAYDONLARI } from '@/collections/MurojaatIjrosi'
import { faylOchir, maxfiySarlavha } from '@/lib/fayl-egasiz'
import { notifyOnCreate } from '@/lib/notify'

/** Murojaatlarni faqat admin va operator ko'radi/o'zgartiradi */

/** Murojaatga biriktirilgan fayllar uchun ruxsat etilgan turlar va hajm */
export const APPEAL_FILE_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]
export const APPEAL_FILE_MAX = 10 * 1024 * 1024 // 10 MB

export const APPEAL_TYPES = [
  { label: 'Ariza', value: 'ariza' },
  { label: 'Taklif', value: 'taklif' },
  { label: 'Shikoyat', value: 'shikoyat' },
] as const

/**
 * Murojaatlarga biriktirilgan fayllar — MAXFIY: ommaga ochiq emas,
 * faqat admin/operator ko'radi. Diskda alohida papkada saqlanadi (git'ga kirmaydi).
 */
export const AppealFiles: CollectionConfig = {
  slug: 'appeal-files',
  labels: { singular: 'Murojaat fayli', plural: 'Murojaat fayllari' },
  admin: { group: G.murojaatlar, hidden: ({ user }) => user?.role !== 'admin' },
  access: {
    // faqat bitta faylni ochish: ro‘yxatni to‘liq ko‘chirib bo‘lmaydi
    read: ({ req }) => (req.user?.role === 'admin' || req.user?.role === 'operator') && !!req.pathname?.includes('/file/'),
    create: () => false, // faqat server action orqali (overrideAccess)
    update: () => false,
    delete: ({ req: { user } }) => user?.role === 'admin',
  },
  fields: [],
  upload: {
    staticDir: 'private-uploads/appeal-files',
    // eski Word (.doc) fayli baytlari böyiça application/x-cfb deb aniqlanadi — usiz .doc rad etilardi
    mimeTypes: [...APPEAL_FILE_TYPES, 'application/x-cfb'],
    modifyResponseHeaders: maxfiySarlavha,
  },
}

/** Saytdagi şakl orqali kelgan ariza, taklif va şikoyatlar (Qonun: murojaat turlari) */
export const Appeals: CollectionConfig = {
  slug: 'appeals',
  labels: { singular: 'Murojaat', plural: 'Murojaatlar' },
  hooks: {
    // oldindan: qadamlar murojaatga majburiy bog‘langan, natijaga biriktirilgan maxfiy fayllar ham o‘chadi
    beforeDelete: [
      async ({ req, id }) => {
        const q = await req.payload.find({ collection: 'appeal-steps', where: { appeal: { equals: id } }, depth: 0, limit: 1000, pagination: false, req, overrideAccess: true })
        await req.payload.delete({ collection: 'appeal-steps', where: { appeal: { equals: id } }, req, overrideAccess: true })
        for (const x of q.docs) if (typeof x.hujjat === 'number') await req.payload.delete({ collection: 'appeal-files', id: x.hujjat, req, overrideAccess: true })
      },
    ],
    afterDelete: [faylOchir('appeal-files', 'file')],
    afterChange: [
      notifyOnCreate({
        subject: (d) => `Saytga yangi murojaat keldi: ${APPEAL_TYPES.find((t) => t.value === d.type)?.label ?? d.type}`,
        lines: (d) => [
          ['Turi', APPEAL_TYPES.find((t) => t.value === d.type)?.label],
          ['Murojaatchi', d.name as string],
          ['Xabar', String(d.message ?? '').slice(0, 300)],
        ],
      }),
    ],
  },
  admin: {
    group: G.murojaatlar,
    hidden: murojaatYashirin,
    useAsTitle: 'name',
    defaultColumns: ['name', 'type', 'status', 'createdAt'],
  },
  defaultSort: '-createdAt',
  access: {
    read: ({ req: { user } }) => user?.role === 'admin', // operator panel orqali ko‘radi
    create: () => false, // faqat server action orqali (overrideAccess)
    update: () => false, // holat va izoh faqat panel amallari bilan
    delete: ({ req: { user } }) => user?.role === 'admin',
  },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'type', label: 'Turi', type: 'select', required: true, options: APPEAL_TYPES.map((t) => ({ ...t })) },
        {
          name: 'status',
          label: 'Holati',
          type: 'select',
          required: true,
          defaultValue: 'yangi',
          options: [
            { label: 'Yangi', value: 'yangi' },
            { label: 'Ko‘rib chiqilmoqda', value: 'jarayonda' },
            { label: 'Yopildi', value: 'yopildi' },
          ],
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'name', label: 'Ism-familiya', type: 'text', required: true },
        { name: 'phone', label: 'Telefon', type: 'text', required: true },
        { name: 'email', label: 'Elektron pochta', type: 'email' },
      ],
    },
    { name: 'message', label: 'Xabar', type: 'textarea', required: true },
    { name: 'file', label: 'Biriktirilgan fayl', type: 'upload', relationTo: 'appeal-files' },
    { name: 'tgChat', label: 'Telegram', type: 'relationship', relationTo: 'tg-chats', index: true, admin: { readOnly: true } },
    { name: 'note', label: 'Ichki izoh (faqat xodimlar uchun)', type: 'textarea' },
    ...IJRO_MAYDONLARI,
  ],
  timestamps: true,
}
