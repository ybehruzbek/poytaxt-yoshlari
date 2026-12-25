import 'server-only'

import { toJoriyAlifbo } from '@/lib/alifbo'
import { ottlarRoyxati } from '@/lib/guvohnoma/ottlar'

import { type Band, isBand, XORIJ } from './shaxs'

const str = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '')

/** Shakldagi “O‘qish yoki ish joyi” qismi (components/azolik/Joy.tsx): bandligi, hududi va nomi */
export async function joyOqi(fd: FormData): Promise<{ band: Band; region?: string; place: string } | { xato: string }> {
  const band = str(fd.get('band'))
  if (!isBand(band)) return { xato: 'O‘qishingiz yoki ishlashingizni tanlang.' }
  const l = await ottlarRoyxati()
  const r = str(fd.get('region'))
  const region = r === XORIJ || l.some((x) => x.hudud === r) ? r : undefined
  const tanlov = str(fd.get('place'))
  if (band === 'talaba' && tanlov !== 'boshqa') {
    const h = l.find((x) => x.ott.includes(tanlov))
    return h ? { band, region: h.hudud, place: tanlov } : { xato: 'Oliy ta’lim tashkilotini ro‘yxatdan tanlang.' }
  }
  const nom = str(fd.get('placeOther'))
  if (nom.length < 3 || nom.length > 200) return { xato: band === 'ishlaydi' ? 'Korxona yoki tashkilot nomini to‘liq yozing.' : 'Ta’lim muassasasi nomini to‘liq yozing.' }
  if (!region && band !== 'talaba') return { xato: 'Hududni tanlang.' }
  return { band, region, place: toJoriyAlifbo(nom) }
}
