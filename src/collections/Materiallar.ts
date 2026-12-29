import type { CollectionConfig } from 'payload'

import { maxfiySarlavha } from '@/lib/fayl-egasiz'
import { HOLATLAR, TURLAR } from '@/lib/material/tur'

/**
 * Boshlang‘ich tashkilotlarning materiallari. E’lon qilingunga qadar hech qayerda ochiq emas: REST yopiq, rasmlar maxfiy papkada.
 * Holat faqat server kodi orqali o‘zgaradi (lib/material/oqim.ts).
 */
const yopiq = { read: () => false, create: () => false, update: () => false, delete: () => false }
const tanlov = (l: readonly string[]) => l.map((v) => ({ label: v, value: v }))

/** Tekshiruvdagi rasmlar: e’lon qilinganda nusxasi ochiq kutubxonaga o‘tadi */
export const OrgPhotos: CollectionConfig = {
  slug: 'org-photos',
  admin: { hidden: true },
  access: yopiq,
  upload: { staticDir: 'private-uploads/materiallar', mimeTypes: ['image/webp'], modifyResponseHeaders: maxfiySarlavha },
  fields: [
    { name: 'place', type: 'text', required: true, index: true },
    { name: 'media', type: 'relationship', relationTo: 'media' }, // e’lon qilingan nusxasi: qayta e’londa yana ko‘chirilmaydi
  ],
}

export const OrgMaterials: CollectionConfig = {
  slug: 'org-materials',
  admin: { hidden: true },
  access: yopiq,
  hooks: {
    beforeDelete: [
      async ({ req, id }) => {
        const o = { req, overrideAccess: true } as const
        const m = await req.payload.findByID({ collection: 'org-materials', id, depth: 0, ...o })
        await req.payload.delete({ collection: 'org-logs', where: { material: { equals: id } }, ...o })
        const rasmlar = (m.photos ?? []).flatMap((p) => (typeof p.photo === 'number' ? [p.photo] : []))
        await req.payload.update({ collection: 'org-materials', id, data: { photos: [] }, ...o })
        for (const r of rasmlar) {
          // boshqa materialda ishlatilayotgan rasmga tegilmaydi
          const n = await req.payload.count({ collection: 'org-materials', where: { and: [{ id: { not_equals: id } }, { 'photos.photo': { equals: r } }] }, ...o })
          if (!n.totalDocs) await req.payload.delete({ collection: 'org-photos', id: r, ...o })
        }
      },
    ],
  },
  fields: [
    { name: 'kind', type: 'select', required: true, options: tanlov(TURLAR.map((t) => t.v)), index: true },
    { name: 'status', type: 'select', required: true, defaultValue: 'qoralama', options: tanlov(Object.keys(HOLATLAR)), index: true },
    { name: 'place', type: 'text', required: true, index: true },
    { name: 'createdBy', type: 'relationship', relationTo: 'officers', index: true },
    { name: 'ready', type: 'checkbox', defaultValue: false }, // muallif tayyorladi, yetakchi yuborishi kerak
    { name: 'title', type: 'text' },
    { name: 'excerpt', type: 'textarea' },
    { name: 'body', type: 'textarea' },
    { name: 'eventDate', type: 'date' },
    { name: 'eventPlace', type: 'text' },
    { name: 'albumType', type: 'text' },
    { name: 'video', type: 'text' },
    { name: 'authorName', type: 'text' },
    { name: 'photos', type: 'array', fields: [{ name: 'photo', type: 'relationship', relationTo: 'org-photos', required: true }, { name: 'alt', type: 'text' }] },
    // yuboruvchining tasdiqlari
    { name: 'togri', type: 'checkbox', defaultValue: false },
    { name: 'huquq', type: 'checkbox', defaultValue: false },
    { name: 'rozi', type: 'checkbox', defaultValue: false },
    { name: 'voyaga', type: 'checkbox', defaultValue: false }, // tasvirda 18 yoshga to‘lmaganlar bor
    { name: 'firstSentAt', type: 'date', index: true }, // birinchi yuborilgan payt: muntazamlik va haftalik chegara shundan
    { name: 'sentAt', type: 'date' },
    { name: 'dueAt', type: 'date', index: true },
    { name: 'reviewer', type: 'relationship', relationTo: 'users' },
    { name: 'reviewAt', type: 'date' }, // muharrirning oxirgi harakati: 30 daqiqadan keyin boshqasi olishi mumkin
    { name: 'scores', type: 'json' },
    { name: 'quality', type: 'number' },
    // bahoni amalda kim qo‘ygani: ko‘rib chiqishga olgan xodimdan boshqa bo‘lishi mumkin
    { name: 'scoredBy', type: 'relationship', relationTo: 'users' },
    // tanlab qayta baholash: boshqa xodim qo‘yadi, farq 20 balldan oshsa — ko‘rib chiqiladi
    { name: 'quality2', type: 'number' },
    { name: 'quality2By', type: 'text' },
    { name: 'onHome', type: 'checkbox', defaultValue: false },
    { name: 'toChannel', type: 'checkbox', defaultValue: false },
    { name: 'scheduledAt', type: 'date', index: true },
    { name: 'publishedAt', type: 'date', index: true },
    { name: 'decidedBy', type: 'text' },
    { name: 'news', type: 'relationship', relationTo: 'news', index: true },
    { name: 'album', type: 'relationship', relationTo: 'albums' },
    { name: 'videoDoc', type: 'relationship', relationTo: 'videos' },
  ],
}

/** O‘chirilmaydigan jurnal: kim, qachon, nima qildi */
export const OrgLogs: CollectionConfig = {
  slug: 'org-logs',
  admin: { hidden: true },
  access: yopiq,
  fields: [
    { name: 'material', type: 'relationship', relationTo: 'org-materials', required: true, index: true },
    { name: 'side', type: 'select', required: true, options: tanlov(['tashkilot', 'matbuot', 'tizim']) },
    { name: 'by', type: 'text' },
    { name: 'act', type: 'text', required: true },
    { name: 'note', type: 'textarea' },
    { name: 'data', type: 'json' }, // o‘zgargan maydonlar: [{ k, t, eski, yangi }]
  ],
}

/** Ko‘rishlar soni: shaxs haqida hech narsa saqlanmaydi, faqat jami son */
export const ContentViews: CollectionConfig = {
  slug: 'content-views',
  admin: { hidden: true },
  access: yopiq,
  fields: [
    { name: 'key', type: 'text', required: true, unique: true }, // “news:12”
    { name: 'total', type: 'number', required: true, defaultValue: 0 },
  ],
}

/** Yakunlangan davr natijasi: muhrlanadi, keyingi o‘zgarishlar unga ta’sir qilmaydi */
export const OrgRatings: CollectionConfig = {
  slug: 'org-ratings',
  admin: { hidden: true },
  access: yopiq,
  fields: [
    { name: 'key', type: 'text', required: true, unique: true }, // “2026-12”
    { name: 'results', type: 'json', required: true },
    { name: 'by', type: 'text', required: true },
    { name: 'closedAt', type: 'date', required: true },
  ],
}

/** Reyting natijasiga e’tiroz: 5 ish kuni ichida beriladi, ball pasaytirilmaydi */
export const OrgAppeals: CollectionConfig = {
  slug: 'org-appeals',
  admin: { hidden: true },
  access: yopiq,
  fields: [
    { name: 'key', type: 'text', required: true, unique: true }, // davr + tashkilot: bitta davrga bitta e’tiroz
    { name: 'period', type: 'text', required: true, index: true },
    { name: 'place', type: 'text', required: true, index: true },
    { name: 'text', type: 'textarea', required: true },
    { name: 'by', type: 'text' },
    { name: 'status', type: 'select', required: true, defaultValue: 'yangi', options: tanlov(['yangi', 'qabul', 'rad']), index: true },
    { name: 'answer', type: 'textarea' },
    { name: 'answeredBy', type: 'text' },
    { name: 'dueAt', type: 'date' },
  ],
}

/** Tashkilotning material yuborishini vaqtincha to‘xtatish. Yozuv o‘chirilmaydi: kim, nega, qachongacha */
export const OrgBlocks: CollectionConfig = {
  slug: 'org-blocks',
  admin: { hidden: true },
  access: yopiq,
  fields: [
    { name: 'place', type: 'text', required: true, index: true },
    { name: 'reason', type: 'textarea', required: true },
    { name: 'until', type: 'date', required: true, index: true },
    { name: 'by', type: 'text', required: true },
    { name: 'liftedAt', type: 'date' },
    { name: 'liftedBy', type: 'text' },
  ],
}
