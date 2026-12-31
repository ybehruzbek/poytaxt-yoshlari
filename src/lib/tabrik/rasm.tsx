import 'server-only'

import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { ImageResponse } from 'next/og'
import sharp from 'sharp'

import { toYangiAlifbo } from '@/lib/alifbo'
import { navbatda } from '@/lib/guvohnoma/navbat'
import { ismShakli } from '@/lib/ism'

import { type Bayram, type Guruh, GURUHLAR, type Odam, type Shrift, toldir, type Yozuv } from './bayramlar'

/**
 * Bayram tabriknomasi, 1080 × 1920 (Instagram Stories): tayyor fon (shablon/{bayram}/{guruh}.webp) ustiga har bir odamning
 * ma’lumoti yoziladi (`joy`dagi yozuvlar). Fondagi matnlar kabi ular ham yangi alifboda chiqadi, bazada joriy alifboda turadi.
 */
const ASOS = path.join(process.cwd(), 'src/lib/tabrik')
const W = 1080

/** Matn katta o‘lchamda chiziladi, keyin joyiga qarab kichraytiriladi: uzun ism ham qirqilmaydi */
const FS = 120
const BALAND = 220
const CHIZIQ = 139

type Fayl = { name: string; data: Buffer; weight: 600 | 700; style: 'normal' | 'italic' }
/** Har bir shrift: asosiy va qiya yozuv, `chiziq` — katta o‘lchamda yozuv chizig‘ining yuqoridan balandligi */
const SHRIFTLAR: Record<Shrift, { asosiy: [string, 600 | 700, 'normal']; qiya: [string, 600 | 700, 'normal' | 'italic']; chiziq: number; l: [string, string, 600 | 700, 'normal' | 'italic'][] }> = {
  klassik: { asosiy: ['Cormorant', 700, 'normal'], qiya: ['CormorantKursiv', 600, 'italic'], chiziq: CHIZIQ, l: [['Cormorant', 'src/lib/tabrik/shrift/Cormorant-Bold.ttf', 700, 'normal'], ['CormorantKursiv', 'src/lib/tabrik/shrift/Cormorant-SemiBoldItalic.ttf', 600, 'italic']] },
  zamonaviy: { asosiy: ['Inter, InterRaqam', 700, 'normal'], qiya: ['InterYengil, InterRaqam', 600, 'normal'], chiziq: 144, l: [['Inter', 'src/lib/guvohnoma/shrift/Inter-Bold.ttf', 700, 'normal'], ['InterYengil', 'src/lib/guvohnoma/shrift/Inter-SemiBold.ttf', 600, 'normal'], ['InterRaqam', 'src/lib/guvohnoma/shrift/InterRaqam-Bold.ttf', 700, 'normal'], ['InterRaqam', 'src/lib/guvohnoma/shrift/InterRaqam-SemiBold.ttf', 600, 'normal']] },
}
const oqilgan = new Map<Shrift, Promise<Fayl[]>>()
function shrift(k: Shrift): Promise<Fayl[]> {
  const bor = oqilgan.get(k)
  if (bor) return bor
  const p = Promise.all(SHRIFTLAR[k].l.map(async ([name, yol, weight, style]) => ({ name, data: await readFile(path.join(process.cwd(), yol)), weight, style })))
  oqilgan.set(k, p)
  p.catch(() => oqilgan.delete(k))
  return p
}

/** Shriftda yo‘q belgilar tashlab yuboriladi (aks holda chizuvchi ularni tashqi serverdan izlaydi) */
const toza = (s: string) => s.replace(/[^\u0020-\u007E\u00A0-\u024F\u02BC\u0400-\u04FF\u2010-\u2015\u2018-\u201D\u2116]/g, '').replace(/\s+/g, ' ').trim()

/** Bazadagi ma’lumot rasmga yozishga tayyorlanadi: bosh harflar to‘g‘rilanadi, shriftda yo‘q belgilar olinadi */
export function odamdan(x: { ism?: unknown; ota?: unknown; familiya?: unknown; tashkilot?: unknown; raqam?: unknown }): Odam {
  const s = (v: unknown) => toza(typeof v === 'string' ? v : '')
  const ota = s(ismShakli(s(x.ota)))
  return { ism: s(ismShakli(s(x.ism))), ota: /\p{L}/u.test(ota) ? ota : '', familiya: s(ismShakli(s(x.familiya))), tashkilot: s(x.tashkilot), raqam: s(x.raqam) }
}

type Bolak = { t: string; qiya: boolean; /** oldingi bo‘lakdan probel bilan ajralgan */ oraliq: boolean }
/** Bitta qator katta o‘lchamda chiziladi va chetlari qirqiladi */
async function qator(l: Bolak[], j: Yozuv): Promise<{ png: Buffer; left: number; en: number }> {
  const f = SHRIFTLAR[j.shrift]
  const uzunlik = l.reduce((n, x) => n + [...x.t].length, 0)
  const r = new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', alignItems: 'baseline', paddingLeft: 40, paddingTop: 40, fontSize: FS, lineHeight: 1, whiteSpace: 'nowrap' }}>
        {l.map((x, i) => {
          const [fontFamily, fontWeight, fontStyle] = x.qiya ? f.qiya : f.asosiy
          return (
            <div key={i} style={{ display: 'flex', fontFamily, fontWeight, fontStyle, color: x.qiya ? j.kursiv : j.rang, marginRight: l[i + 1]?.oraliq ? FS * 0.2 : 0 }}>
              {x.t}
            </div>
          )
        })}
      </div>
    ),
    { width: Math.max(1400, 700 + uzunlik * 80), height: BALAND, fonts: await shrift(j.shrift) },
  )
  const png = Buffer.from(await r.arrayBuffer())
  const { info } = await sharp(png).trim({ background: '#00000000', threshold: 1 }).toBuffer({ resolveWithObject: true })
  return { png, left: -(info.trimOffsetLeft ?? 0), en: info.width }
}

/** Matn o‘rtasiga eng yaqin probeldan ikkiga bo‘linadi. Bo‘linmasa — null */
function ikkigaBol(l: Bolak[]): [Bolak[], Bolak[]] | null {
  const sozlar = l.flatMap((x) => x.t.split(' ').map((t, i) => ({ t, qiya: x.qiya, oraliq: i ? true : x.oraliq })))
  const jami = sozlar.reduce((n, x) => n + x.t.length, 0)
  let eng = 0
  let farq = Infinity
  let n = 0
  sozlar.forEach((x, i) => {
    if (i && x.oraliq && Math.abs(jami / 2 - n) < farq) (farq = Math.abs(jami / 2 - n), (eng = i))
    n += x.t.length
  })
  if (!eng) return null
  const yig = (s: typeof sozlar) => s.reduce<Bolak[]>((r, x) => (r.length && r.at(-1)!.qiya === x.qiya ? [...r.slice(0, -1), { ...r.at(-1)!, t: `${r.at(-1)!.t}${x.oraliq ? ' ' : ''}${x.t}` }] : [...r, x]), [])
  return [yig(sozlar.slice(0, eng)), yig(sozlar.slice(eng))]
}

type Qatlam = { input: Buffer; left: number; top: number }
async function yozuv(j: Yozuv, odam: Odam, umumiy: string): Promise<Qatlam[]> {
  const xom = toldir(j.matn, odam, umumiy)
  const l: Bolak[] = xom.map((x, i) => ({ t: toza(toYangiAlifbo(x.t)), qiya: x.qiya, oraliq: i > 0 && (/^\s/.test(x.t) || /\s$/.test(xom[i - 1].t)) })).filter((x) => x.t)
  if (!l.length) return []
  const bir = await qator(l, j)
  let qatorlar = [bir]
  if (j.ikki && j.max / bir.en < (0.62 * j.fs) / FS) {
    const b = ikkigaBol(l)
    if (b) qatorlar = [await qator(b[0], j), await qator(b[1], j)]
  }
  const k = Math.min(j.fs / FS, j.max / Math.max(...qatorlar.map((q) => q.en)))
  const oraliq = FS * 1.12 * k
  return Promise.all(
    qatorlar.map(async (q, i) => {
      const w = Math.round(q.en * k)
      const y = j.y + (i - (qatorlar.length - 1) / 2) * oraliq
      const input = await sharp(q.png).extract({ left: q.left, top: 0, width: q.en, height: BALAND }).resize(w, Math.round(BALAND * k), { fit: 'fill' }).png({ compressionLevel: 1 }).toBuffer()
      return { input, left: Math.max(0, Math.min(W - w, Math.round(j.ortada ? j.x - w / 2 : j.x))), top: Math.max(0, Math.round(y - SHRIFTLAR[j.shrift].chiziq * k)) }
    }),
  )
}

/** Panelda yuklangan fonlar maxfiy papkada, kod bilan qo‘shilgan bayramniki shablon papkasida turadi */
export const FON_PAPKA = 'private-uploads/tabrik'
function fonYoli(b: Bayram, guruh: Guruh): string {
  if (!b.fon) return path.join(ASOS, 'shablon', b.v, `${guruh}.webp`)
  const nom = b.fon[guruh]
  if (!nom) throw new Error('Tabriknoma rasmi yuklanmagan')
  return path.join(process.cwd(), FON_PAPKA, path.basename(nom))
}

/** Tayyor tabriknoma (JPEG). Guvohnomalar navbati oldinda: tabriknoma faqat bo‘sh joy qolganda chiziladi */
export const tabrikRasmi = (b: Bayram, guruh: Guruh, odam: Odam, yol: 'fon' | 'surat' = 'fon'): Promise<Buffer> =>
  navbatda(async () =>
    sharp(fonYoli(b, guruh))
      .composite((await Promise.all(b.joy[guruh].map((j) => yozuv(j, odam, GURUHLAR.find((g) => g.v === guruh)!.umumiy)))).flat())
      .jpeg({ quality: 92, chromaSubsampling: '4:4:4' })
      .toBuffer(),
    yol,
  )
