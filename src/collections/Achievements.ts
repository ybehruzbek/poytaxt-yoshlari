import type { Access, CollectionConfig } from 'payload'
import { murojaatYashirin } from '@/admin/access'
import { G } from '@/admin/groups'
import { faylOchir } from '@/lib/fayl-egasiz'
import { YUTUQ_TURI } from '@/lib/kabinet/yutuq-turi'

const staff: Access = ({ req: { user } }) => user?.role === 'admin' || user?.role === 'operator'

/** Shaxsiy kabinetga odam o‘zi kiritgan yutuq (diplom, sertifikat, loyiha). Hujjat biriktirilsa, Kengash tekshiradi */
export const Achievements: CollectionConfig = {
  slug: 'achievements',
  labels: { singular: 'Yutuq', plural: 'Yutuqlar' },
  admin: { group: G.murojaatlar, hidden: murojaatYashirin, useAsTitle: 'title', defaultColumns: ['title', 'name', 'status', 'createdAt'] },
  defaultSort: '-createdAt',
  access: { read: staff, create: () => false, update: () => false, delete: ({ req: { user } }) => user?.role === 'admin' },
  hooks: { afterDelete: [faylOchir('appeal-files', 'file')] },
  fields: [
    {
      name: 'status',
      label: 'Holati',
      type: 'select',
      required: true,
      defaultValue: 'ozi',
      index: true,
      options: [
        { label: 'Tekshirish kerak', value: 'yangi' },
        { label: 'Tasdiqlandi', value: 'qabul' },
        { label: 'Tasdiqlanmadi', value: 'rad' },
        { label: 'O‘zi kiritgan (hujjatsiz)', value: 'ozi' },
      ],
    },
    { name: 'name', label: 'Egasi', type: 'text', required: true },
    { name: 'kind', label: 'Turi', type: 'select', required: true, options: YUTUQ_TURI.map((x) => ({ label: x.t, value: x.v })) },
    { name: 'title', label: 'Yutuq', type: 'text', required: true, maxLength: 240 },
    { name: 'year', label: 'Yili', type: 'number', required: true },
    { name: 'text', label: 'Izoh', type: 'textarea', maxLength: 600 },
    { name: 'file', label: 'Hujjat', type: 'upload', relationTo: 'appeal-files' },
    { name: 'link', label: 'Dalil havolasi', type: 'text', maxLength: 300, index: true },
    { name: 'level', label: 'Til darajasi', type: 'text', maxLength: 10 },
    { name: 'from', label: 'Boshlangan oyi', type: 'text', maxLength: 7 },
    { name: 'to', label: 'Tugagan oyi', type: 'text', maxLength: 7 },
    { name: 'reason', label: 'Rad etish sababi (odamga ko‘rinadi)', type: 'text', maxLength: 300 },
    { name: 'decidedAt', label: 'Qaror sanasi', type: 'date', admin: { readOnly: true } },
    // bir xil hujjatni ikki kishi yuklasa, panelda ogohlantirish chiqadi
    { name: 'fileHash', type: 'text', index: true, admin: { hidden: true }, access: { update: () => false } },
    { name: 'chat', label: 'Telegram', type: 'relationship', relationTo: 'tg-chats', required: true, index: true, access: { update: () => false }, admin: { readOnly: true } },
    { name: 'note', label: 'Ichki izoh (faqat xodimlar uchun)', type: 'textarea' },
  ],
  timestamps: true,
}
