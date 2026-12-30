import type { CollectionConfig } from 'payload'

const xodim = ({ req: { user } }: { req: { user: { role?: string } | null } }) => user?.role === 'admin' || user?.role === 'operator'

/** OTTda yetakchi saylash bo‘yicha Kengash ishi: holati, mas’ul xodim va izoh. Faqat panelda ko‘rinadi, server amali yozadi */
export const TashkilotIshi: CollectionConfig = {
  slug: 'tashkilot-ishi',
  dbName: 'tashkilot_ishi',
  admin: { hidden: true },
  access: { read: xodim as never, create: () => false, update: () => false, delete: () => false },
  fields: [
    { name: 'place', type: 'text', required: true, unique: true },
    { name: 'holat', type: 'text' },
    { name: 'masul', type: 'text' },
    { name: 'izoh', type: 'textarea' },
    { name: 'kim', type: 'text' }, // oxirgi o‘zgartirgan xodim
  ],
}
