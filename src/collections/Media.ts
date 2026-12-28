import { APIError, type CollectionConfig } from 'payload'
import sharp from 'sharp'

import { kontentYashirin } from '@/admin/access'
import { G } from '@/admin/groups'

import { imloMatn } from '../lib/imlo-hook'
import { relativeUrls } from '../lib/relative-url'

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Rasm', plural: 'Rasmlar kutubxonasi' },
  admin: {
    group: G.sozlamalar,
    hidden: kontentYashirin,
    description: 'Saytdagi barcha rasmlar. Papkalar bo‘yicha tartiblangan (Tadbirlar, Loyihalar, Hamkorlar…). Rasm qo‘shilganda kichik nusxalari o‘zi yaratiladi.',
  },
  folders: true,
  hooks: {
    afterRead: [relativeUrls],
    // hajmi kichik, lekin o‘lchami ulkan rasm ochilganda server xotirasini to‘ldiradi
    beforeOperation: [
      async ({ args, req, operation }) => {
        const f = req.file
        if ((operation === 'create' || operation === 'update') && f?.data?.length) {
          const m = await sharp(f.data, { limitInputPixels: false }).metadata().catch(() => null)
          if (m && (m.width ?? 0) * (m.height ?? 0) > 50_000_000) throw new APIError('Rasm o‘lchami juda katta. 50 megapikseldan kichik rasm yuklang.', 400, null, true)
        }
        return args
      },
    ],
  },
  access: {
    // rasm fayllari hammaga ochiq, lekin kutubxona ro‘yxati (e’lon qilinmagan rasmlar ham) faqat xodimlarga
    read: ({ req }) => !!req.user || req.payloadAPI === 'local' || !!req.pathname?.includes('/file/'),
    create: ({ req: { user } }) => !!user && user.role !== 'operator',
    update: ({ req: { user } }) => !!user && user.role !== 'operator',
    delete: ({ req: { user } }) => user?.role === 'admin',
  },
  fields: [
    {
      name: 'alt',
      label: 'Tavsif (alt matn)',
      type: 'text',
      required: true,
      localized: true,
      hooks: { beforeChange: [imloMatn] },
    },
  ],
  upload: {
    // Fayllar VPS diskida saqlanadi (O'zbekistonda)
    staticDir: 'media',
    // SVG qabul qilinmaydi: ichiga soxta shakl yoki yo‘naltirish yashirish mumkin
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'],
    // telefondan olingan katta surat (4000+ px) saytga şu hajmda çiqmasin: asl nusxa 2000 px gaça kiçraytiriladi
    resizeOptions: { width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true },
    imageSizes: [
      { name: 'thumb', width: 400, height: 300, position: 'centre' },
      { name: 'card', width: 800, height: 500, position: 'centre' },
      { name: 'hero', width: 1600 },
    ],
    // 82 — közga farqi sezilmaydi, fayl ~35% yengil: sayt tezroq oçiladi, server rasmni tezroq tayyorlaydi
    formatOptions: { format: 'webp', options: { quality: 82 } },
    // brauzer rasmni bir hafta keşda saqlaydi, keyingi oçilişlarda qayta yuklamaydi;
    // muddat tugagaç ham eski nusxa darhol körsatiladi va fonda yangilanadi
    modifyResponseHeaders: ({ headers }) => {
      headers.set('cache-control', 'public, max-age=604800, stale-while-revalidate=86400')
      return headers
    },
  },
}
