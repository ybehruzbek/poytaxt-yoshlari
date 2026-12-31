import type { Access, CollectionConfig } from 'payload'

import { faylOchir } from '@/lib/fayl-egasiz'
import { DARAJALAR } from '@/lib/guvohnoma/daraja'

const staff: Access = ({ req: { user } }) => user?.role === 'admin' || user?.role === 'operator'
const bosqichlar = DARAJALAR.map((d) => ({ label: d.t, value: d.v }))

/**
 * A’zolik bosqichiga arizalar (Faol, Tashabbuskor, Peshqadam). Talabaning arizasini avval OTT yetakchisi ko‘radi,
 * so‘ng administrator Kengash qarorini kiritadi (lib/boshqaruv/bosqich-actions.ts). Yozish faqat server kodi orqali.
 */
export const LevelRequests: CollectionConfig = {
  slug: 'level-requests',
  labels: { singular: 'Bosqich arizasi', plural: 'Bosqich arizalari' },
  admin: { hidden: true, useAsTitle: 'name' },
  defaultSort: '-createdAt',
  access: { read: staff, create: () => false, update: () => false, delete: () => false },
  hooks: { afterDelete: [faylOchir('appeal-files', 'files')] },
  fields: [
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'yangi',
      index: true,
      options: [
        { label: 'Kengash qarorini kutmoqda', value: 'yangi' },
        { label: 'OTT yetakchisida', value: 'tavsiya' },
        { label: 'Ma’qullandi, anketa kutilmoqda', value: 'anketa' },
        { label: 'Bosqich berildi', value: 'qabul' },
        { label: 'Rad etildi', value: 'rad' },
      ],
    },
    { name: 'member', type: 'relationship', relationTo: 'memberships', index: true },
    { name: 'name', type: 'text', required: true },
    { name: 'place', type: 'text', required: true, index: true },
    { name: 'from', type: 'select', required: true, options: bosqichlar },
    { name: 'level', type: 'select', required: true, options: bosqichlar },
    { name: 'text', type: 'textarea', required: true },
    { name: 'files', type: 'relationship', relationTo: 'appeal-files', hasMany: true },
    { name: 'leaderReview', type: 'select', options: [{ label: 'Tavsiya berdi', value: 'ha' }, { label: 'Tavsiya bermadi', value: 'yoq' }] },
    { name: 'leaderNote', type: 'textarea' },
    { name: 'reason', type: 'textarea' }, // rad etish sababi: a’zoga ko‘rinadi
    { name: 'note', type: 'textarea' }, // ichki izoh
    { name: 'openKey', type: 'text', unique: true }, // ochiq ariza bitta bo‘lsin: ko‘rib chiqilgach bo‘shatiladi
  ],
  timestamps: true,
}
