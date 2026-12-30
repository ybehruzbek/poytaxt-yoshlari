import type { CollectionConfig } from 'payload'

/** Qarorlar tarixi: ariza, guvohnoma va murojaat bo‘yicha qaysi xodim qachon nima qilgani. O‘zgartirilmaydi va o‘chirilmaydi, faqat server yozadi */
export const XodimJurnali: CollectionConfig = {
  slug: 'xodim-jurnali',
  dbName: 'xodim_jurnali',
  admin: { hidden: true },
  access: { read: ({ req: { user } }) => user?.role === 'admin', create: () => false, update: () => false, delete: () => false },
  fields: [
    { name: 'tur', type: 'text', required: true, index: true }, // to‘plam nomi: memberships, officers…
    { name: 'yozuv', type: 'number', required: true, index: true },
    { name: 'amal', type: 'text', required: true },
    { name: 'izoh', type: 'text' },
    { name: 'kim', type: 'text', required: true }, // xodim ismi: hisob o‘chirilsa ham qoladi
    { name: 'xodim', type: 'number' },
  ],
}
