import type { CollectionConfig } from 'payload'

import { maxfiySarlavha } from '@/lib/fayl-egasiz'

/** Bayram tabriknomalari: panelning “Tabriknomalar” bo‘limida yaratiladi. REST yopiq, faqat server kodi yozadi (lib/boshqaruv/bayram-actions.ts) */
const yopiq = { read: () => false, create: () => false, update: () => false, delete: () => false }

/** Tabriknoma foni: 1080 × 1920, ism joyi bo‘sh */
export const BayramFonlari: CollectionConfig = {
  slug: 'bayram-fonlari',
  admin: { hidden: true },
  access: yopiq,
  upload: { staticDir: 'private-uploads/tabrik', mimeTypes: ['image/webp'], modifyResponseHeaders: maxfiySarlavha },
  fields: [],
}

export const Bayramlar: CollectionConfig = {
  slug: 'bayramlar',
  admin: { hidden: true },
  access: yopiq,
  fields: [
    { name: 'nomi', type: 'text', required: true },
    { name: 'dan', type: 'text', required: true }, // YYYY-MM-DD, Toshkent kuni
    { name: 'gacha', type: 'text', required: true },
    { name: 'izoh', type: 'textarea', required: true }, // rasm ostidagi matn
    { name: 'joy', type: 'json' }, // { yetakchilar: Joy, koordinatorlar: Joy, azolar: Joy }
    { name: 'yetakchilar', type: 'relationship', relationTo: 'bayram-fonlari' },
    { name: 'koordinatorlar', type: 'relationship', relationTo: 'bayram-fonlari' },
    { name: 'azolar', type: 'relationship', relationTo: 'bayram-fonlari' },
    { name: 'kimga', type: 'text' }, // hamma | ayol | erkak: 8-mart tabrigi faqat ayollarga boradi
    { name: 'kim', type: 'text' }, // yaratgan administrator
  ],
}
