import type { CollectionConfig } from 'payload'

import { kontent, qoralamali, kontentYashirin } from '@/admin/access'
import { G } from '@/admin/groups'
import { ALBUM_TYPES, SERIES, VIDEO_TYPES } from '@/components/axborot/data'
import { MEDIA_KINDS } from '@/components/axborot/oav'
import { PRESS_KINDS } from '@/components/axborot/press'
import { bandlar, boglanma, havola, kod, manzilNomi, matn, qator, rasmlar, sana, son, tanlov, uzunMatn } from '@/fields'
import { faqatServer, tashkilotVakolati } from '@/lib/material/vakolat-qoida'
import { saytManzil, yangilash } from '@/lib/revalidate'

/** “Axborot xizmati”: fotoalbomlar, videolar, press-relizlar, OAVda Kengaş haqida */

const AX = '/axborot-xizmati'
const kun = { pickerAppearance: 'dayOnly' as const, displayFormat: 'd MMMM yyyy' }
const opts = (r: Record<string, string>) => Object.entries(r).map(([value, label]) => ({ label, value }))

export const Albums: CollectionConfig = {
  slug: 'albums',
  labels: { singular: 'Fotoalbom', plural: 'Fotoalbomlar' },
  admin: {
    group: G.axborot,
    useAsTitle: 'title',
    defaultColumns: ['photos', 'title', 'date', 'type', 'place'],
    description: 'Saytdagi “Fotogalereya” sahifasi. Suratlarning birdaniga bir nechtasini tanlab yuklash mumkin; birinchi surat — albom muqovasi.',
    preview: (_d, { locale }) => saytManzil(`${AX}/fotogalereya`, locale),
    hidden: kontentYashirin,
  },
  defaultSort: '-date',
  access: kontent,
  hooks: { ...yangilash(), beforeChange: [tashkilotVakolati] },
  fields: [
    matn('title', 'Albom nomi', { majburiy: true }),
    qator(
      { ...sana('date', 'Sana', { majburiy: true }), admin: { width: '30%', date: kun } },
      tanlov('type', 'Turi', opts(ALBUM_TYPES), { majburiy: true, kenglik: '30%' }),
      matn('place', 'Joyi', { kenglik: '40%' }),
    ),
    rasmlar('photos', 'Suratlar', { majburiy: true, izoh: 'Tartibni sudrab o‘zgartirish mumkin. Birinchi uchta surat albom kartasida ko‘rinadi.' }),
    son('post', 'Kanal posti raqami', { yonda: true, izoh: 'Telegram kanaldagi asl post (bo‘lsa).' }),
    { name: 'org', label: 'Boshlang‘ich tashkilot', type: 'text', index: true, access: faqatServer, admin: { readOnly: true } },
    { name: 'orgAuthor', label: 'Muallif (tashkilotdan)', type: 'text', access: faqatServer, admin: { readOnly: true } },
  ],
}

export const Videos: CollectionConfig = {
  slug: 'videos',
  labels: { singular: 'Video', plural: 'Videolar' },
  admin: {
    group: G.axborot,
    useAsTitle: 'title',
    defaultColumns: ['title', 'date', 'type', 'short'],
    description:
      'Saytdagi “Videogalereya” sahifasi. YouTube kanaldagi yangi videolar o‘zi chiqadi; bu yerda — arxiv, turkum va turini belgilash uchun.',
    preview: (_d, { locale }) => saytManzil(`${AX}/videogalereya`, locale),
    hidden: kontentYashirin,
  },
  defaultSort: '-date',
  access: kontent,
  hooks: { ...yangilash(), beforeChange: [tashkilotVakolati] },
  fields: [
    matn('title', 'Video nomi', { majburiy: true }),
    qator(
      kod('youtubeId', 'YouTube ID', { majburiy: true, kenglik: '40%', namuna: 'hSJUcwB0qUM', izoh: 'Havoladagi “v=” dan keyingi qism; qisqa videoda — havolaning oxirgi qismi.' }),
      { name: 'short', label: 'Qisqa video (Shorts)', type: 'checkbox', admin: { width: '30%' } },
      { ...sana('date', 'Sana'), admin: { width: '30%', date: kun } },
    ),
    qator(
      tanlov('type', 'Turi', opts(VIDEO_TYPES), { kenglik: '35%' }),
      tanlov('series', 'Turkum', SERIES.map((s) => ({ label: s.title, value: s.key })), { kenglik: '35%' }),
      son('sec', 'Davomiyligi (soniya)', { kenglik: '30%' }),
    ),
    { name: 'org', label: 'Boshlang‘ich tashkilot', type: 'text', index: true, access: faqatServer, admin: { readOnly: true } },
    { name: 'orgAuthor', label: 'Muallif (tashkilotdan)', type: 'text', access: faqatServer, admin: { readOnly: true } },
  ],
}

export const Press: CollectionConfig = {
  slug: 'press',
  labels: { singular: 'Press-reliz', plural: 'Press-relizlar' },
  admin: {
    group: G.axborot,
    useAsTitle: 'title',
    defaultColumns: ['title', 'kind', 'date', '_status'],
    description: 'Saytdagi “Press-relizlar” sahifasi: rasmiy axborotlar va OAV uchun anonslar.',
    preview: (doc, { locale }) => saytManzil(`${AX}/press-relizlar/${doc.slug ?? ''}`, locale),
    hidden: kontentYashirin,
  },
  defaultSort: '-date',
  access: qoralamali,
  versions: { drafts: true, maxPerDoc: 30 },
  hooks: yangilash(),
  fields: [
    matn('title', 'Sarlavha', { majburiy: true }),
    qator(tanlov('kind', 'Turi', opts(PRESS_KINDS), { majburiy: true, kenglik: '50%' }), { ...sana('date', 'E’lon qilingan sana', { majburiy: true }), admin: { width: '50%', date: kun } }),
    uzunMatn('lead', 'Birinchi xatboshi (eng muhim fakt)', { majburiy: true, qator: 3 }),
    bandlar('body', 'Matn (xatboshilar)', { band: 'Xatboshi' }),
    {
      name: 'facts',
      label: 'Asosiy raqamlar',
      type: 'array',
      labels: { singular: 'Raqam', plural: 'Raqamlar' },
      fields: [qator(matn('v', 'Raqam', { majburiy: true, kenglik: '30%', namuna: '70+' }), matn('k', 'Izoh', { majburiy: true, kenglik: '70%' }))],
    },
    {
      name: 'event',
      label: 'Anons uchun: tadbir vaqti va joyi',
      type: 'group',
      admin: { condition: (d) => d?.kind === 'anons' },
      fields: [qator(matn('when', 'Sana', { kenglik: '35%', namuna: '18-oktabr' }), matn('time', 'Vaqt', { kenglik: '20%', namuna: '10:00' }), matn('place', 'Joyi', { kenglik: '45%' }))],
    },
    qator({ ...boglanma('album', 'Fotoalbom', 'albums'), admin: { width: '50%' } }, { ...boglanma('video', 'Video', 'videos'), admin: { width: '50%' } }),
    manzilNomi('title'),
  ],
}

export const Oav: CollectionConfig = {
  slug: 'oav',
  labels: { singular: 'OAV materiali', plural: 'OAVda Kengash haqida' },
  admin: {
    group: G.axborot,
    useAsTitle: 'title',
    defaultColumns: ['title', 'outlet', 'date'],
    description: 'Saytdagi “OAVda Kengash haqida” sahifasi: boshqa nashr va saytlardagi materiallarga havolalar.',
    preview: (_d, { locale }) => saytManzil(`${AX}/oav`, locale),
    hidden: kontentYashirin,
  },
  defaultSort: '-date',
  access: kontent,
  hooks: yangilash(),
  fields: [
    matn('title', 'Material sarlavhasi', { majburiy: true }),
    qator(matn('outlet', 'Nashr yoki sayt nomi', { majburiy: true, kenglik: '50%' }), kod('domain', 'Domen', { kenglik: '25%', namuna: 'gov.uz' }), { ...sana('date', 'Sana', { majburiy: true }), admin: { width: '25%', date: kun } }),
    qator(tanlov('kind', 'Turi', opts(MEDIA_KINDS), { majburiy: true, kenglik: '50%' }), tanlov('lang', 'Tili', [{ label: 'O‘zbekcha', value: 'uz' }, { label: 'Rushcha', value: 'ru' }], { majburiy: true, kenglik: '50%', sukut: 'uz' })),
    havola('url', 'Havola', { majburiy: true }),
    uzunMatn('sum', 'Qisqacha mazmuni', { majburiy: true, qator: 3 }),
  ],
}
