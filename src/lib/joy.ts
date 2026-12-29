import 'server-only'

import { toJoriyAlifbo } from '@/lib/alifbo'
import { ottlarRoyxati } from '@/lib/guvohnoma/ottlar'

import { TUMANLAR } from '@/config/tumanlar'

import { ishJoyi, ishJoyiXatosi } from './ish-joyi'
import { joyXatosi, muassasaNomi, ottTop } from './joy-nomi'
import { muassasalar } from './muassasalar'
import { type Band, isBand, XORIJ } from './shaxs'

const str = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '')

/** Shakldagi “O‘qish yoki ish joyi” qismi (components/azolik/Joy.tsx): bandligi, hududi va nomi. `royxatsiz` — talaba yozgan OTT ro‘yxatdan topilmadi, nomini xodim tekshiradi */
export async function joyOqi(fd: FormData): Promise<{ joy: { band: Band; region?: string; place: string }; royxatsiz?: boolean } | { xato: string }> {
  const band = str(fd.get('band'))
  if (!isBand(band)) return { xato: 'O‘qishingiz yoki ishlashingizni tanlang.' }
  const l = await ottlarRoyxati()
  const r = str(fd.get('region'))
  const region = r === XORIJ || l.some((x) => x.hudud === r) ? r : undefined
  const tanlov = str(fd.get('place'))
  if (band === 'talaba' && tanlov !== 'boshqa') {
    const h = l.find((x) => x.ott.includes(tanlov))
    return h ? { joy: { band, region: h.hudud, place: tanlov } } : { xato: 'Oliy ta’lim tashkilotini ro‘yxatdan tanlang.' }
  }
  if (!region && band !== 'talaba') return { xato: 'Hududni tanlang.' }
  if (band === 'ishlaydi') {
    const [tur, soha] = [str(fd.get('ishTuri')), str(fd.get('ishSohasi'))]
    const n = str(fd.get('placeOther'))
    const nomi = n.length > 200 ? n : toJoriyAlifbo(n)
    const xato = ishJoyiXatosi(tur, nomi, soha) ?? (nomi && nomi.length > 2 ? joyXatosi(band, nomi) : null)
    return xato ? { xato } : { joy: { band, region, place: ishJoyi(tur, nomi, soha) } }
  }
  const yozilgan = str(fd.get('placeOther'))
  let nom = yozilgan.length > 200 ? yozilgan : toJoriyAlifbo(yozilgan)
  if (band === 'oquvchi') {
    const tumanlar = (region && TUMANLAR[region]) || []
    const tuman = str(fd.get('tuman'))
    if (tumanlar.length && !tumanlar.includes(tuman)) return { xato: 'Tuman yoki shaharni tanlang.' }
    // ro‘yxatdan tanlangan muassasa; topilmagani qo‘lda yoziladi
    if (tanlov && tanlov !== 'boshqa') {
      if (!region || !muassasalar(region, tuman).includes(tanlov)) return { xato: 'Ta’lim muassasasini ro‘yxatdan tanlang.' }
      return { joy: { band, region, place: muassasaNomi(tuman, tanlov) } }
    }
    if (!tanlov && !yozilgan) return { xato: 'Ta’lim muassasasini ro‘yxatdan tanlang.' }
    nom = muassasaNomi(tuman, nom)
  }
  const xato = joyXatosi(band, nom)
  if (xato) return { xato }
  if (band !== 'talaba') return { joy: { band, region, place: nom } }
  // “Ro‘yxatda yo‘q” deb yozilgan nom ko‘pincha ro‘yxatda bor: “Kiut” → “Toshkent kimyo xalqaro universiteti”
  const topildi = ottTop(nom, (region ? l.filter((x) => x.hudud === region) : l).flatMap((x) => x.ott)) ?? ottTop(nom, l.flatMap((x) => x.ott))
  if (topildi) return { joy: { band, region: l.find((x) => x.ott.includes(topildi))?.hudud, place: topildi } }
  return { joy: { band, region, place: nom }, royxatsiz: true }
}
