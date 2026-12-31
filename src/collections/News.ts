import { saytniYangila } from '@/lib/revalidate'
import { APIError, type CollectionBeforeChangeHook, type CollectionConfig, slugField, type Where } from 'payload'
import { isEditor, kontentYashirin } from '@/admin/access'
import { G } from '@/admin/groups'

import type { User } from '@/payload-types'

import { imloMatn, imloRichText } from '../lib/imlo-hook'
import { elonHuquqi, TASHKILOTNIKI } from '../lib/material/vakolat'
import { slugifyUz } from '../lib/slugify'

export const NEWS_CATEGORIES = [
  { label: 'Kengash faoliyati', value: 'kengash' },
  { label: 'Boshlang‘ich tashkilotlar', value: 'boshlangich' },
  { label: 'Imkoniyatlar', value: 'imkoniyat' },
  { label: 'Tadbir', value: 'tadbir' },
  { label: 'Maqolalar', value: 'maqola' },
] as const

/** Matndagi havola faqat oddiy manzil bo‘ladi: javascript:, data: va “//begona” ko‘rinishidagilari saqlanmaydi */
const HAVOLA = /^(https?:\/\/|mailto:|tel:|#|\/(?![/\\]))/i
const yomonHavola = (n: unknown): boolean => {
  if (!n || typeof n !== 'object') return false
  if (Array.isArray(n)) return n.some(yomonHavola)
  const { type, fields, children, root } = n as { type?: string; fields?: { url?: unknown; linkType?: string }; children?: unknown; root?: unknown }
  if ((type === 'link' || type === 'autolink') && fields?.linkType !== 'internal' && !(typeof fields?.url === 'string' && HAVOLA.test(fields.url))) return true
  return yomonHavola(children) || yomonHavola(root)
}
const havolalarTekshir: CollectionBeforeChangeHook = ({ data }) => {
  if (yomonHavola(data.content)) throw new APIError('Matndagi havola manzili noto‘g‘ri. U https:// bilan boshlansin.', 400, null, true)
  return data
}

/**
 * Tashkilot materialidan chiqqan yangilikni saytga chiqarish, saytdagisini o‘zgartirish va olish — vakolatli xodimga. Qoida shu yerda:
 * panel ham, REST ham, versiyani tiklash ham shundan o‘tadi. Server kodi (tasdiqlangan material) foydalanuvchisiz yozadi.
 * `qoralama` belgisini faqat panel qo‘yadi: qoralama saqlanganda saytdagi nusxa o‘zgarmaydi.
 */
const tashkilotVakolati: CollectionBeforeChangeHook = ({ data, originalDoc, req, context }) => {
  if (!req.user || context?.qoralama === true || !originalDoc?.org || elonHuquqi(req.user as User)) return data
  // holatiga qaralmaydi: saytda turgan yangilikning oxirgi versiyasi qoralama bo‘lishi ham mumkin
  throw new APIError(TASHKILOTNIKI, 403, null, true)
}
const faqatServer = { create: () => false, update: () => false }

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
  hooks: {
    beforeChange: [havolalarTekshir, tashkilotVakolati],
    // saytda turgan (yoki saytdan olingan) yangilik o‘zgarsa, sahifalar darhol yangilanadi; qoralama saqlanishi saytga ta’sir qilmaydi
    afterChange: [({ doc, previousDoc }) => ([doc._status, previousDoc?._status].includes('published') ? saytniYangila() : undefined)],
    afterDelete: [() => saytniYangila()],
    // baho va reaksiyalar yangiliksiz qolmaydi: aks holda baza yangilikni o‘chirtirmaydi
    beforeDelete: [
      async ({ id, req }) => {
        for (const collection of ['news-ratings', 'news-reactions'] as const) await req.payload.delete({ collection, where: { news: { equals: id } }, req, overrideAccess: true })
      },
    ],
  },
  access: {
    // mehmonlar va operator faqat vaqti kelgan, e’lon qilinganlarni ko‘radi; kontent xodimlari — hammasini
    read: ({ req: { user } }) => (isEditor(user) ? true : ({ and: [{ _status: { equals: 'published' } }, { publishedAt: { less_than_equal: new Date().toISOString() } }] } as Where)),
    readVersions: ({ req: { user } }) => isEditor(user),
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
    // boshlang‘ich tashkilotdan kelgan material (lib/material): muallifi, tashkiloti va bosh sahifaga chiqishi
    { name: 'org', label: 'Boshlang‘ich tashkilot', type: 'text', index: true, access: faqatServer, admin: { readOnly: true, description: 'Material tashkilotdan kelgan bo‘lsa, o‘zi to‘ldiriladi' } },
    { name: 'orgAuthor', label: 'Muallif (tashkilotdan)', type: 'text', access: faqatServer, admin: { readOnly: true } },
    { name: 'onHome', label: 'Bosh sahifada ham ko‘rsatish', type: 'checkbox', defaultValue: false, admin: { condition: (d) => !!d?.org } },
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
