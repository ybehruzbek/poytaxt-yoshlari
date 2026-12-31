import 'server-only'

import { db } from '@/lib/tgchat/yozish'
import type { Bayramlar } from '@/payload-types'

import { type Bayram, BAYRAMLAR, type Guruh, GURUHLAR, JOY, joyOl } from './bayramlar'

/** Panelda qo‘shilgan bayram kaliti “b12”: yuborish hisobi shu nom bilan yuritiladi, nomi o‘zgarsa ham kalit o‘zgarmaydi */
const kalitdan = (v: unknown) => (typeof v === 'string' && /^b\d{1,9}$/.test(v) ? Number(v.slice(1)) : null)

function ayla(d: Bayramlar): Bayram {
  const joy = (d.joy ?? {}) as Record<string, unknown>
  const fon: Bayram['fon'] = {}
  for (const { v } of GURUHLAR) {
    const f = d[v]
    if (f && typeof f === 'object' && f.filename) fon[v] = f.filename
  }
  return { v: `b${d.id}`, id: d.id, t: d.nomi, dan: d.dan, gacha: d.gacha, izoh: d.izoh, kursiv: JOY.kursiv!, fon, joy: Object.fromEntries(GURUHLAR.map(({ v }) => [v, joyOl(joy[v]) ?? JOY])) as Record<Guruh, typeof JOY> }
}

/** Hamma bayramlar, eng yangisi birinchi */
export async function hammaBayram(): Promise<Bayram[]> {
  const r = await (await db()).find({ collection: 'bayramlar', depth: 1, limit: 200, pagination: false, overrideAccess: true })
  return [...BAYRAMLAR, ...r.docs.map(ayla)].sort((a, b) => b.dan.localeCompare(a.dan))
}
export async function bayramOl(v: unknown): Promise<Bayram | null> {
  const id = kalitdan(v)
  if (!id) return BAYRAMLAR.find((b) => b.v === v) ?? null
  const d = await (await db()).findByID({ collection: 'bayramlar', id, depth: 1, overrideAccess: true, disableErrors: true })
  return d ? ayla(d) : null
}
