import { type CollectionConfig, slugField } from 'payload'
import { kontentYashirin } from '@/admin/access'
import { G } from '@/admin/groups'

import { imloMatn, imloRichText } from '../lib/imlo-hook'
import { slugifyUz } from '../lib/slugify'

export const NEWS_CATEGORIES = [
  { label: 'Kengash faoliyati', value: 'kengash' },
  { label: 'Boshlang‘ich tashkilotlar', value: 'boshlangich' },
  { label: 'Imkoniyatlar', value: 'imkoniyat' },
  { label: 'Tadbir', value: 'tadbir' },
] as const

/** Yangiliklar. Saytda faqat "e'lon qilingan" (published) yangiliklar ko'rinadi. */
export const News: CollectionConfig = {
  slug: 'news',
  labels: { singular: 'Yangilik', plural: 'Yangiliklar' },
  admin: {
    group: G.yangiliklar,
    hidden: kontentYashirin,
    useAsTitle: 'title',
    defaultColumns: ['title', 'category', 'publishedAt', '_status'],
  },
  defaultSort: '-publishedAt',
  versions: { drafts: true },
  access: {
    // mehmonlar faqat e'lon qilinganlarni ko'radi, xodimlar — hammasini
    read: ({ req: { user } }) => (user ? true : { _status: { equals: 'published' } }),
    create: ({ req: { user } }) => !!user && user.role !== 'operator',
    update: ({ req: { user } }) => !!user && user.role !== 'operator',
    delete: ({ req: { user } }) => user?.role === 'admin',
  },
  fields: [
    {
      name: 'title',
      label: 'Sarlavha',
      type: 'text',
      required: true,
      localized: true,
      hooks: { beforeChange: [imloMatn] },
    },
    slugField({
      useAsSlug: 'title',
      slugify: ({ valueToSlugify }) => (typeof valueToSlugify === 'string' ? slugifyUz(valueToSlugify) : undefined),
    }),
    {
      type: 'row',
      fields: [
        {
          name: 'category',
          label: 'Turkum',
          type: 'select',
          required: true,
          defaultValue: 'kengash',
          options: NEWS_CATEGORIES.map((c) => ({ ...c })),
        },
        {
          name: 'publishedAt',
          label: 'Sana',
          type: 'date',
          required: true,
          defaultValue: () => new Date().toISOString(),
          admin: { date: { pickerAppearance: 'dayAndTime' } },
          index: true,
        },
      ],
    },
    { name: 'image', label: 'Asosiy rasm', type: 'upload', relationTo: 'media', required: true },
    {
      name: 'imageCaption',
      label: 'Rasm izohi (ixtiyoriy)',
      type: 'text',
      localized: true,
      hooks: { beforeChange: [imloMatn] },
    },
    {
      name: 'excerpt',
      label: 'Qisqa matn (bosh sahifa uchun)',
      type: 'textarea',
      required: true,
      localized: true,
      maxLength: 320,
      hooks: { beforeChange: [imloMatn] },
    },
    { name: 'content', label: 'To‘liq matn', type: 'richText', localized: true, hooks: { beforeChange: [imloRichText] } },
    {
      name: 'gallery',
      label: 'Fotogalereya (ixtiyoriy)',
      type: 'upload',
      relationTo: 'media',
      hasMany: true,
      maxRows: 24,
    },
    {
      type: 'row',
      fields: [
        { name: 'author', label: 'Muallif', type: 'relationship', relationTo: 'authors' },
        {
          name: 'tags',
          label: 'Teglar',
          type: 'text',
          hasMany: true,
          maxRows: 12,
          admin: { description: 'Har bir tegni alohida kiriting, masalan: Kitobxonlik, Talabalar' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'kind',
          label: 'Turi',
          type: 'select',
          required: true,
          defaultValue: 'yangilik',
          index: true,
          options: [
            { label: 'Yangilik', value: 'yangilik' },
            { label: 'E’lon (tanlov, ro‘yxatdan o‘tish, kurs)', value: 'elon' },
            { label: 'Kelgusi tadbir', value: 'tadbir' },
            { label: 'Tabrik', value: 'tabrik' },
          ],
          admin: { description: 'E’lonlar — “E’lonlar” sahifasida, kelgusi tadbirlar — bosh sahifadagi “Yaqin tadbirlar”da, tabriklar — yangiliklar orasida sana bo‘yicha va “Tabriklar” rubrikasida' },
        },
        { name: 'eventDate', label: 'Tadbir sanasi', type: 'date', index: true, admin: { date: { pickerAppearance: 'dayAndTime' }, condition: (d) => d?.kind === 'tadbir' } },
        { name: 'eventPlace', label: 'Tadbir joyi', type: 'text', admin: { condition: (d) => d?.kind === 'tadbir' }, hooks: { beforeChange: [imloMatn] } },
      ],
    },
    {
      name: 'tgId',
      label: 'Telegram post raqami',
      type: 'number',
      unique: true,
      index: true,
      admin: { position: 'sidebar', readOnly: true, description: 'Kanaldan avtomatik olingan yangilik' },
    },
    // Saytdan Telegram kanalga yuborish (lib/tg/post.ts): qisqa matn + “Saytda o‘qish” tugmasi
    {
      name: 'tgSend',
      label: 'Telegram kanalga ham yuborish',
      type: 'checkbox',
      defaultValue: true,
      admin: { position: 'sidebar' },
    },
    {
      name: 'tgText',
      label: 'Telegram uchun qisqa matn',
      type: 'textarea',
      maxLength: 900,
      admin: { position: 'sidebar', description: 'Bo‘sh bo‘lsa — qisqa matn olinadi' },
      hooks: { beforeChange: [imloMatn] },
    },
    {
      name: 'tgSentAt',
      label: 'Telegram kanalga yuborilgan vaqt',
      type: 'date',
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'tgMessageId',
      label: 'Telegram post raqami (saytdan yuborilgan)',
      type: 'number',
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'source',
      label: 'Manba havolasi (masalan, Telegram post)',
      type: 'text',
      validate: (v: unknown) =>
        !v || (typeof v === 'string' && /^https:\/\/[^\s]+$/.test(v)) || 'Havola https:// bilan boshlansin',
    },
  ],
}
