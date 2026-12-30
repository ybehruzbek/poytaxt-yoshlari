import 'server-only'

import config from '@payload-config'
import { getPayload } from 'payload'

import { getOtts } from '@/lib/cms/biz'
import { telefonKorinish } from '@/lib/telefon'
import type { Officer } from '@/payload-types'

import { guvohnomaHolati } from './daraja'
import { ottTuri, talimNomi } from './kengash-nomi'
import { lavozim, YETAKCHI_KORADI } from './lavozim'
import { bugunSana, nuqtali } from './muddat'

const db = () => getPayload({ config })

/** Kengash qamrovidagi OTTlar (boshqaruv panelidagi ro‘yxat): yetakchi va koordinator arizasida bir xil nom tanlanadi */
export const kengashOttlari = async () => [...new Set((await getOtts()).map((o) => o.otm))].sort((a, b) => a.localeCompare(b, 'uz'))
/** OTTning amaldagi guvohnomaga ega yoshlar yetakchisi */
export async function amaldagiYetakchi(place: string): Promise<Officer | null> {
  const r = await (await db()).find({
    collection: 'officers',
    where: { and: [{ post: { equals: 'yetakchi' } }, { place: { equals: place } }, { status: { equals: 'qabul' } }, { certRevokedAt: { exists: false } }] },
    sort: '-certIssuedAt',
    limit: 5,
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  return r.docs.find((d) => d.certNo && guvohnomaHolati(d, bugunSana()) === 'haqiqiy') ?? null
}

export const amaldagi = (m: Officer) => m.post === 'yetakchi' && m.status === 'qabul' && !!m.certNo && guvohnomaHolati(m, bugunSana()) === 'haqiqiy'

/** Koordinator kartasi uchun: turi, yo‘nalishi yoki fakulteti */
const koordinator = (d: Officer) => ({
  id: d.id,
  name: d.name,
  tur: lavozim(d.post).t as string,
  belgi: d.post === 'yonalish' ? ('yonalish' as const) : d.post === 'fakultet' ? ('bosh' as const) : ('fakultet' as const),
  asosiy: (d.post === 'fakultet' ? d.faculty : d.direction) || d.unit || '',
  fakultet: d.post === 'fakyonalish' ? (d.faculty ?? '') : '',
  birlik: d.unit ?? '',
  joy: { post: d.post as string, ott: ottTuri(d.place) as string, yonalish: d.direction ?? '', fakultet: d.faculty ?? '' },
})

/** Yetakchi javobini kutayotgan koordinatorlar */
export async function kutayotganlar(place: string) {
  const r = await (await db()).find({
    collection: 'officers',
    where: { and: [{ status: { equals: 'tavsiya' } }, { place: { equals: place } }, { post: { in: [...YETAKCHI_KORADI] } }] },
    sort: 'createdAt',
    limit: 50,
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  return r.docs.map((d) => ({
    ...koordinator(d),
    kurs: d.course ?? '',
    talim: talimNomi(d.major, d.course),
    telefon: telefonKorinish(d.phone),
    sana: nuqtali(d.appointedAt),
    surat: !!d.photo,
  }))
}

const TO_LIQ = { depth: 1, pagination: false, overrideAccess: true } as const
export const yetakchiById = async (id: number): Promise<Officer | null> => (await (await db()).find({ collection: 'officers', where: { id: { equals: id } }, limit: 1, ...TO_LIQ })).docs[0] ?? null

/** Kabinetga kira oladigan muallif: yetakchi ruxsat bergan, guvohnomasi amaldagi koordinator. U faqat material tayyorlaydi */
export const amaldagiMuallif = (m: Officer) => YETAKCHI_KORADI.includes(m.post) && !!m.muallif && m.status === 'qabul' && !!m.certNo && guvohnomaHolati(m, bugunSana()) === 'haqiqiy'
export async function muallifByChat(chat: number): Promise<Officer | null> {
  const r = await (await db()).find({ collection: 'officers', where: { and: [{ tgChat: { equals: chat } }, { muallif: { equals: true } }, { status: { equals: 'qabul' } }] }, sort: '-certIssuedAt', limit: 10, ...TO_LIQ })
  return r.docs.find(amaldagiMuallif) ?? null
}

/** Telegram hisobiga bog‘langan amaldagi yetakchi */
export async function yetakchiByChat(chat: number): Promise<Officer | null> {
  const r = await (await db()).find({ collection: 'officers', where: { and: [{ tgChat: { equals: chat } }, { post: { equals: 'yetakchi' } }, { status: { equals: 'qabul' } }] }, sort: '-certIssuedAt', limit: 10, ...TO_LIQ })
  return r.docs.find(amaldagi) ?? null
}

/** Yetakchi javob bergan yoki Kengash ko‘rgan koordinatorlar: holati bilan */
export async function koribChiqilganlar(place: string) {
  const r = await (await db()).find({ collection: 'officers', where: { and: [{ status: { not_equals: 'tavsiya' } }, { place: { equals: place } }, { post: { in: [...YETAKCHI_KORADI] } }] }, sort: '-updatedAt', limit: 100, depth: 0, pagination: false, overrideAccess: true })
  return r.docs.map((d) => {
    const h = d.certNo ? guvohnomaHolati(d, bugunSana()) : null
    const holat = d.status === 'rad' ? 'Rad etilgan' : h === 'haqiqiy' ? 'Guvohnoma berilgan' : h === 'bekor' ? 'Guvohnoma bekor qilingan' : h ? 'Guvohnoma muddati tugagan' : d.leaderReview === 'yoq' ? 'Siz rad etgansiz, Kengash ko‘rib chiqmoqda' : 'Kengash ko‘rib chiqmoqda'
    return { ...koordinator(d), holat, yaxshi: h === 'haqiqiy', kengashda: d.status === 'yangi', ozgaradi: d.status === 'yangi' && d.leaderReview === 'ha' && !d.certNo }
  })
}

/** Kabinet logini — guvohnoma raqami */
export const yetakchiByLogin = async (certNo: string): Promise<Officer | null> => (await (await db()).find({ collection: 'officers', where: { and: [{ certNo: { equals: certNo } }, { post: { equals: 'yetakchi' } }] }, limit: 1, ...TO_LIQ })).docs[0] ?? null
