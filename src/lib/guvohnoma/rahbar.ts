import 'server-only'

import config from '@payload-config'
import { getPayload } from 'payload'

import { getOtts } from '@/lib/cms/biz'
import { getFaoliyat } from '@/lib/cms/faoliyat'
import type { Officer } from '@/payload-types'

import { guvohnomaHolati } from './daraja'
import { type Hujjat, tokenBoyicha } from './hujjat'
import { YETAKCHI_KORADI } from './lavozim'
import { bugunSana } from './muddat'

const db = () => getPayload({ config })

/** Kengash qamrovidagi OTTlar (boshqaruv panelidagi ro‘yxat): yetakchi va koordinator arizasida bir xil nom tanlanadi */
export const kengashOttlari = async () => [...new Set((await getOtts()).map((o) => o.otm))].sort((a, b) => a.localeCompare(b, 'uz'))
/** Koordinatorlar uchun faoliyat yo‘nalishlari */
export const yonalishlar = async () => (await getFaoliyat('uz')).directions.map((d) => d.short)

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

/** Shaxsiy havola egasi amaldagi yetakchi bo‘lsa — uning yozuvi */
export async function yetakchiKaliti(token: string): Promise<Officer | null> {
  const h: Hujjat | null = await tokenBoyicha(token)
  return h?.tur === 'rahbar' && amaldagi(h.m) ? h.m : null
}
export const amaldagi = (m: Officer) => m.post === 'yetakchi' && m.status === 'qabul' && !!m.certNo && guvohnomaHolati(m, bugunSana()) === 'haqiqiy'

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
  return r.docs.map((d) => ({ id: d.id, name: d.name, post: d.post, unit: d.unit ?? '' }))
}
