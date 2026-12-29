import type { GlobalConfig } from 'payload'

/** Yetakchi kabineti sozlamalari: boshqaruv panelidan o‘zgartiriladi (Tashkilot materiallari sahifasi) */
export const YetakchiSozlama: GlobalConfig = {
  slug: 'yetakchi-sozlama',
  label: 'Yetakchi kabineti sozlamalari',
  admin: { hidden: true },
  access: { read: ({ req: { user } }) => user?.role === 'admin', update: ({ req: { user } }) => user?.role === 'admin' },
  fields: [{ name: 'materiallar', label: 'Tashkilot materiallari va reyting yoqilgan', type: 'checkbox', defaultValue: false }],
}
