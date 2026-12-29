import 'server-only'

import config from '@payload-config'
import { getPayload } from 'payload'

import type { Officer } from '@/payload-types'

import { guvohnomaHolati } from './daraja'
import { qisqaNom, talimNomi, YONALISHLAR } from './kengash-nomi'
import { bugunSana, nuqtali } from './muddat'

/** Saytda ko‘rinadigan ma’lumot: telefon va pochta bu yerga OLINMAYDI */
export type Azo = { id: number; ism: string; nom: string; izoh: string; surat: string | null; sana: string; tarmoq: { t: string; href: string }[] }
/** Yetakchi bu yerda yo‘q: uning ma’lumoti va surati Kengash kiritgan OTT yozuvidan olinadi (components/boshlangich/YoshlarKengashi) */
export type YoshlarKengashi = { yonalishlar: Azo[]; fakultetlar: { nom: string; azolar: Azo[] }[] }

/** Saytda ko‘rsatiladigan yozuv: roziligi bor va guvohnomasi amalda */
export const saytda = (o: Officer) => o.post !== 'yetakchi' && !!o.publish && o.status === 'qabul' && !!o.certNo && guvohnomaHolati(o, bugunSana()) === 'haqiqiy'

/** Surat almashganda manzili ham o‘zgaradi: brauzerda eskisi qolib ketmaydi */
const rasmId = (x: Officer['photo']) => (x && typeof x === 'object' ? x.id : x)

const azo = (o: Officer): Azo => ({
  id: o.id,
  ism: o.name,
  nom: qisqaNom(o),
  izoh: [o.course, talimNomi(o.major, o.course)].filter(Boolean).join('\n'),
  surat: o.pagePhoto || o.photo ? `/api/kengash/${o.id}?v=${rasmId(o.pagePhoto ?? o.photo)}` : null,
  sana: nuqtali(o.appointedAt),
  tarmoq: [],
})

export async function yoshlarKengashi(place: string): Promise<YoshlarKengashi> {
  const payload = await getPayload({ config })
  const r = await payload.find({ collection: 'officers', where: { and: [{ place: { equals: place } }, { status: { equals: 'qabul' } }, { publish: { equals: true } }, { post: { not_equals: 'yetakchi' } }] }, sort: '-certIssuedAt', limit: 500, depth: 0, pagination: false, overrideAccess: true })
  const l = r.docs.filter(saytda)
  // avval asosiy yo‘nalishlar o‘z tartibida, so‘ng qolganlari; fakultetda birinchi bo‘lib bosh koordinator turadi
  const orin = (o: Officer) => (o.post === 'fakultet' ? -1 : ((YONALISHLAR as readonly string[]).indexOf(o.direction ?? '') + 1 || 99))
  const tartibli = (x: Officer[]) => x.sort((a, b) => orin(a) - orin(b)).map(azo)
  const fak = l.filter((o) => o.post === 'fakultet' || o.post === 'fakyonalish')
  const nomlar = [...new Set(fak.map((o) => o.faculty ?? ''))].sort((a, b) => a.localeCompare(b, 'uz'))
  return {
    yonalishlar: tartibli(l.filter((o) => o.post === 'yonalish')),
    fakultetlar: nomlar.map((nom) => ({ nom, azolar: tartibli(fak.filter((o) => o.faculty === nom)) })).filter((f) => f.nom && f.azolar.length),
  }
}
