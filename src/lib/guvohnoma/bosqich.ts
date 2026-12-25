import 'server-only'

import config from '@payload-config'
import { getPayload } from 'payload'

import type { LevelRequest } from '@/payload-types'

import { type Daraja, DARAJALAR } from './daraja'

const db = () => getPayload({ config })

/** A’zoning bosqich arizalari: oxirgisi birinchi */
export async function bosqichArizalari(member: number): Promise<LevelRequest[]> {
  return (await (await db()).find({ collection: 'level-requests', where: { member: { equals: member } }, sort: '-createdAt', limit: 5, depth: 0, pagination: false, overrideAccess: true })).docs
}

/** Yetakchining tavsiyasini kutayotgan arizalar */
export async function tavsiyaKutayotganlar(place: string) {
  const r = await (await db()).find({
    collection: 'level-requests',
    where: { and: [{ status: { equals: 'tavsiya' } }, { place: { equals: place } }] },
    sort: 'createdAt',
    limit: 50,
    depth: 1,
    pagination: false,
    overrideAccess: true,
  })
  return r.docs.map((d) => ({ id: d.id, name: d.name, level: d.level, text: d.text, files: (d.files ?? []).map((f, i) => ({ n: i, nom: typeof f === 'object' ? (f.filename ?? 'Fayl') : 'Fayl' })) }))
}

/** Hozirgidan yuqori bosqichlar */
export const yuqoriBosqichlar = (hozir: unknown) => {
  const i = Math.max(0, DARAJALAR.findIndex((d) => d.v === hozir))
  return DARAJALAR.slice(i + 1) as unknown as { v: Daraja; t: string; d: string }[]
}
