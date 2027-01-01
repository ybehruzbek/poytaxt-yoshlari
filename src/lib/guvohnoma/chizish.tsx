import 'server-only'

import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { ImageResponse } from 'next/og'
import type { CSSProperties, ReactElement } from 'react'
import sharp from 'sharp'

import { toYangiAlifbo } from '@/lib/alifbo'
import { ruscha as tarjima, tashkilotRu } from '@/lib/til/ruscha'
import type { Membership, Officer, Volunteer } from '@/payload-types'

import { type Daraja, FUQAROLIK, isDaraja } from './daraja'
import type { Hujjat } from './hujjat'
import type { IsmRu } from './ism-ru'
import { lavozim } from './lavozim'
import { nuqtali } from './muddat'
import { a4Pdf, kartaPdf } from './pdf'
import { qrKod } from './qr'
import { type Olchov, olchovchi, satrlarga, sigdirish } from './satrlar'
import joy from './shablon/joy.json'
import joyRu from './shablon/ru/joy.json'
import { isVolDaraja, type VolDaraja } from './volontyor-daraja'

/**
 * Guvohnoma va stori plakati: tayyor fon (shablon/*.webp) ustiga a’zoning ma’lumoti yoziladi.
 * Guvohnomadagi o‘zbekcha qiymatlar YANGI alifboda chiqadi (2026-12-24 qarori), bazada joriy alifboda turadi.
 */
const W = 856
const H = 540
/** Chizish aniqligi: ekran uchun 2× (508 dpi), chop etish uchun 3× (762 dpi — karta printerlaridan yuqori) */
const EKRAN = 2
const BOSMA = 3
const ASOS = path.join(process.cwd(), 'src/lib/guvohnoma')
export const SURATLAR = path.join(process.cwd(), 'private-uploads/azo-suratlari')
const SITE = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')

type Joy = { x: number; y: number; w: number; h: number; fs: number; lh: number }
const J = joy as unknown as Record<string, Record<string, Joy>>
const JRU = joyRu as unknown as Record<string, Record<string, Joy>>
const joyi = (ru?: Ru) => (ru ? JRU : J)

/** Ruscha-inglizcha ko‘rinish: `ism` — odam tasdiqlagan kirillcha yozuv, bo‘lmasa faqat lotincha chiqadi */
export type Ru = { ism: IsmRu | null }
const shablon = (tur: string, d: string, Z = EKRAN, ru?: Ru) => path.join(ASOS, 'shablon', ru ? 'ru' : '', `${Z === BOSMA ? 'bosma-' : ''}${tur}-${d}.webp`)

let shriftlar: Promise<{ name: string; data: Buffer; weight: 600 | 700; style: 'normal' }[]> | null = null
export const shrift = () =>
  (shriftlar ??= Promise.all(
    // InterRaqam — faqat “№” belgisi: asosiy fayl qisqartirilgan, unda bu belgi yo‘q va chizuvchi uni tashqi serverdan izlar edi
    (['SemiBold', 'Bold'] as const).flatMap((n) => [['Inter', n], ['InterRaqam', n]] as const).map(async ([oila, n]) => ({
      name: oila,
      data: await readFile(path.join(ASOS, 'shrift', `${oila}-${n}.ttf`)),
      weight: n === 'Bold' ? (700 as const) : (600 as const),
      style: 'normal' as const,
    })),
  ))

let olchovi: Promise<Olchov> | null = null
const olchov = () => (olchovi ??= shrift().then((l) => olchovchi(l.find((x) => x.name === 'Inter' && x.weight === 600)!.data)))

/** Shriftda yo‘q belgilar tashlab yuboriladi (aks holda chizuvchi ularni tashqi serverdan izlaydi) */
export const toza = (s: string) => s.replace(/[^\u0020-\u007E\u00A0-\u024F\u02B9-\u02BF\u0400-\u04FF\u2010-\u2015\u2018-\u201D\u2026\u2116]/g, '').trim()
const yangi = (s: string) => toza(toYangiAlifbo(s))
const katta = (s: string) => yangi(s).toUpperCase()

/** Bir qatorga sig‘diradigan harf o‘lchami (Inter bosh harflarining o‘rtacha kengligi bo‘yicha) */
const sigdir = (matn: string, fs: number, eni: number) => Math.max(fs * 0.5, Math.min(fs, eni / Math.max(1, [...matn].length * 0.7)))

function Qator({ Z, j, matn: xom, eni, ong, qalin }: { Z: number; j: Joy; matn: string; eni?: number; ong?: boolean; qalin?: boolean }) {
  const matn = toza(xom) // tarjima yoki kirillcha ism ham shriftda bor belgilardan iborat bo‘lsin
  const w = eni ?? j.w
  const st: CSSProperties = {
    position: 'absolute',
    left: (ong ? j.x + j.w - w : j.x) * Z,
    top: j.y * Z,
    width: w * Z,
    height: j.h * Z,
    display: 'flex',
    alignItems: 'center',
    justifyContent: ong ? 'flex-end' : 'flex-start',
    fontSize: sigdir(matn, j.fs, w) * Z,
    fontWeight: qalin ? 700 : 600,
    letterSpacing: -0.1 * Z,
    whiteSpace: 'nowrap',
  }
  return <div style={st}>{matn}</div>
}

/** Ism qatori: ruscha ko‘rinishda kirillchasi asosiy, ostida pasportdagi lotinchasi. `tor` — qatorlar orasida joy kam bo‘lgan kartalar */
function Ism({ kr, tor, ...x }: { Z: number; j: Joy; matn: string; eni: number; qalin?: boolean; kr?: string; tor?: boolean }) {
  if (!kr) return <Qator {...x} />
  const { j } = x
  const k = kr.toLocaleUpperCase('ru')
  return tor ? (
    <>
      <Qator {...x} matn={k} j={{ ...j, y: j.y - j.h * 0.1, h: j.h * 0.62, fs: j.fs * 0.76 }} />
      <Qator {...x} qalin={false} j={{ ...j, y: j.y + j.h * 0.6, h: j.h * 0.38, fs: j.fs * 0.48 }} />
    </>
  ) : (
    <>
      <Qator {...x} matn={k} />
      <Qator {...x} qalin={false} j={{ ...j, y: j.y + j.h - 0.5, h: 19, fs: 16.5 }} />
    </>
  )
}
/** Yo‘nalish, fakultet va fuqarolik: lug‘atda ruschasi bo‘lsa, ruscha. Tashkilot nomi til/tashkilot.ts da: firma va brendlar o‘z holicha qoladi */
const ruQiymat = (s: string, ru?: Ru) => (ru ? toza(tarjima(s) ?? s.split(', ').map((q) => tarjima(q) ?? yangi(q)).join(', ')) : yangi(s))
const joyNomi = (s: string, ru?: Ru) => {
  const t = ru ? tashkilotRu(s) : null
  return t ? toza(t).replace(/ № /g, '\u00a0№\u00a0') : yangi(s)
}

/** Matn qatlami: shaffof PNG */
async function qatlam(ich: ReactElement, Z: number): Promise<Buffer> {
  const r = new ImageResponse(ich, { width: W * Z, height: H * Z, fonts: await shrift() })
  return Buffer.from(await r.arrayBuffer())
}

const Varaq = ({ children }: { children: React.ReactNode }) => (
  <div style={{ position: 'relative', display: 'flex', width: '100%', height: '100%', fontFamily: 'Inter, InterRaqam', color: '#10243a' }}>{children}</div>
)

const darajasi = (m: Membership): Daraja => (isDaraja(m.level) ? m.level : 'azo')

async function suratOqi(photo: Membership['photo'], j: Joy, Z: number): Promise<Buffer | null> {
  const id = typeof photo === 'object' ? photo?.id : photo
  if (!id) return null
  const { getPayload } = await import('payload')
  const config = (await import('@payload-config')).default
  const payload = await getPayload({ config })
  const s = await payload.findByID({ collection: 'membership-photos', id, depth: 0, overrideAccess: true, disableErrors: true })
  if (!s?.filename) return null
  const w = Math.round(j.w * Z)
  const h = Math.round(j.h * Z)
  const burchak = Buffer.from(`<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${4 * Z}"/></svg>`)
  try {
    return await sharp(path.join(SURATLAR, path.basename(s.filename))).resize(w, h, { fit: 'cover' }).composite([{ input: burchak, blend: 'dest-in' }]).png().toBuffer()
  } catch {
    return null // fayl diskda topilmadi — guvohnoma suratsiz ko‘rinishda chiqadi
  }
}

/** Old tomoni: 1712 × 1080, chop etish uchun 2568 × 1620 */
async function old(m: Membership, Z = EKRAN, ru?: Ru): Promise<Buffer> {
  const surat = await suratOqi(m.photo, joyi(ru).suratli.surat, Z)
  const tur = surat ? 'suratli' : 'suratsiz'
  const j = joyi(ru)[tur]
  const eniIsm = surat ? 226 : 400
  const fuq = FUQAROLIK.find((f) => f.v === m.citizenship) ?? FUQAROLIK[0]
  // “17-maktab” chiziqchada ikki qatorga bo‘linmasin (U+2011)
  const tashkilot = joyNomi(m.place, ru).replace(/(\d)-(?=\p{L})/gu, '$1\u2011')
  const n = [...tashkilot].length
  const tfs = n <= 90 ? j.tashkilot.fs : n <= 130 ? 16 : 13.5
  const matn = await qatlam(
    <Varaq>
      <Ism Z={Z} j={j.familiya} matn={katta(m.lastName ?? '')} eni={eniIsm} qalin={!surat} kr={ru?.ism?.f} tor={!surat} />
      <Ism Z={Z} j={j.ism} matn={katta(m.firstName ?? '')} eni={eniIsm} qalin={!surat} kr={ru?.ism?.i} tor={!surat} />
      <Ism Z={Z} j={j.ota} matn={katta(m.patronymic || '—')} eni={eniIsm} qalin={!surat} kr={ru?.ism?.o} tor={!surat} />
      <Qator Z={Z} j={j.raqam} matn={m.certNo ?? ''} />
      <Qator Z={Z} j={j.tugilgan} matn={nuqtali(m.birthDate)} />
      <Qator Z={Z} j={j.fuqarolik} matn={ru ? ruQiymat(fuq.karta, ru).toLocaleUpperCase('ru') : katta(fuq.karta)} eni={surat ? 236 : 214} />
      <Qator Z={Z} j={j.berilgan} matn={nuqtali(m.certIssuedAt)} ong={!!surat} />
      <Qator Z={Z} j={j.amal} matn={nuqtali(m.certValidUntil)} ong={!!surat} />
      <div
        style={{
          position: 'absolute',
          left: j.tashkilot.x * Z,
          top: j.tashkilot.y * Z,
          width: j.tashkilot.w * Z,
          display: 'flex',
          justifyContent: 'flex-end',
          textAlign: 'right',
          fontSize: tfs * Z,
          lineHeight: 1.3,
          fontWeight: 600,
          letterSpacing: -0.1 * Z,
          wordBreak: 'break-word',
        }}
      >
        {tashkilot}
      </div>
    </Varaq>,
    Z,
  )
  // o‘quvchi va ishlaydigan a’zoda “Boshlang‘ich tashkilot” yozuvi o‘rniga “O‘qish joyi” yoki “Ish joyi” qo‘yiladi
  const yorliq = m.band === 'ishlaydi' || m.band === 'oquvchi' ? [{ input: shablon(`yorliq-${m.band}`, tur, Z, ru), left: Math.round(joyi(ru).yorliq[tur].x * Z), top: Math.round(joyi(ru).yorliq[tur].y * Z) }] : []
  return sharp(shablon(tur, darajasi(m), Z, ru))
    .composite([...yorliq, ...(surat ? [{ input: surat, left: Math.round(j.surat.x * Z), top: Math.round(j.surat.y * Z) }] : []), { input: matn }])
    .png({ compressionLevel: 1 })
    .toBuffer()
}

/** QR koddagi havola: ochiq tekshiruv sahifasi */
export const tekshiruvHavolasi = (kod: string) => `${SITE}/uz/tekshiruv/${kod}`

/** Yetakchi yoki koordinator guvohnomasining old tomoni */
async function rahbarOld(m: Officer, Z = EKRAN, ru?: Ru): Promise<Buffer> {
  const j = joyi(ru).rahbar
  // surat oq hoshiya (5 birlik) ichida turadi
  const jS = { ...j.surat, x: j.surat.x + 5, y: j.surat.y + 5, w: j.surat.w - 10, h: j.surat.h - 10 }
  const surat = await suratOqi(m.photo, jS, Z)
  const tashkilot = joyNomi(m.place, ru)
  const birlik = m.post === 'yetakchi' ? nuqtali(m.appointedAt) : ruQiymat(m.unit ?? '', ru)
  // Uzun yo‘nalish va fakultet nomi: bitta satrga sig‘sa, o‘z qatorida; sig‘masa, guvohnoma raqami pastdagi bo‘sh qatorga tushadi va joy kengayadi
  const inter = await olchov()
  const uzun = [...birlik].length > 20
  const tor = uzun ? sigdirish(birlik, inter, { eni: 262, boyi: 24, eng: 19, kami: 15, oraliq: 1.14 }) : null
  const keng = uzun && !tor
  // 9 o‘lchamda yetti satr sig‘adi: undan uzuni kesiladi, raqam ustiga chiqmaydi
  const nom = tor ?? (keng ? (sigdirish(birlik, inter, { eni: 262, boyi: 76, eng: 17, kami: 9, oraliq: 1.14 }) ?? { fs: 9, satr: (satrlarga(birlik, inter, 9, 262) ?? [birlik]).slice(0, 7) }) : null)
  const pastga = keng ? joyi(ru).raqampast : null
  const matn = await qatlam(
    <Varaq>
      <Ism Z={Z} j={j.familiya} matn={katta(m.lastName)} eni={272} kr={ru?.ism?.f} tor />
      <Ism Z={Z} j={j.ism} matn={katta(m.firstName)} eni={272} kr={ru?.ism?.i} tor />
      <Ism Z={Z} j={j.ota} matn={katta(m.patronymic || '—')} eni={272} kr={ru?.ism?.o} tor />
      {nom ? (
        <div style={{ position: 'absolute', left: j.maydon.x * Z, top: (j.maydon.y + (keng ? 0.5 : 2)) * Z, width: 272 * Z, display: 'flex', flexDirection: 'column', fontSize: nom.fs * Z, lineHeight: 1.14, fontWeight: 600, letterSpacing: -0.1 * Z, whiteSpace: 'nowrap' }}>
          {nom.satr.map((s, i) => (
            <div key={i} style={{ display: 'flex' }}>{s}</div>
          ))}
        </div>
      ) : (
        <Qator Z={Z} j={j.maydon} matn={birlik} eni={262} />
      )}
      <Qator Z={Z} j={pastga ? { ...j.raqam, y: pastga.raqam.y } : j.raqam} matn={m.certNo ?? ''} />
      <Qator Z={Z} j={j.berilgan} matn={nuqtali(m.certIssuedAt)} />
      <Qator Z={Z} j={j.amal} matn={nuqtali(m.certValidUntil)} />
      <div style={{ position: 'absolute', left: j.tashkilot.x * Z, top: j.tashkilot.y * Z, width: j.tashkilot.w * Z, display: 'flex', fontSize: ([...tashkilot].length <= 100 ? j.tashkilot.fs : 16) * Z, lineHeight: 1.26, fontWeight: 600, letterSpacing: -0.1 * Z, wordBreak: 'break-word' }}>{tashkilot}</div>
    </Varaq>,
    Z,
  )
  return sharp(shablon('rahbar', m.post, Z, ru))
    .composite([...(pastga ? [{ input: shablon('raqampast', 'rahbar', Z, ru), left: Math.round(pastga.bolak.x * Z), top: Math.round(pastga.bolak.y * Z) }] : []), ...(surat ? [{ input: surat, left: Math.round(jS.x * Z), top: Math.round(jS.y * Z) }] : []), { input: matn }])
    .png({ compressionLevel: 1 })
    .toBuffer()
}

const volDarajasi = (m: Volunteer): VolDaraja => (isVolDaraja(m.level) ? m.level : 'volontyor')

/** QR kod rasmi: ochiq tekshiruv sahifasining havolasi */
export const qrRasm = (kod: string, tomon: number) => qrHavola(tekshiruvHavolasi(kod), tomon)

export function qrHavola(havola: string, tomon: number): Buffer {
  const q = qrKod(havola)
  const n = q.length
  const yol = q.flatMap((r, y) => r.map((c, x) => (c ? `M${x} ${y}h1v1h-1z` : ''))).join('')
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${tomon}" height="${tomon}" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path fill="#10243a" d="${yol}"/></svg>`)
}

/** Volontyor guvohnomasining old tomoni: QR kod shu yerda, tadbirda skanerlash uchun */
async function volOld(m: Volunteer, Z = EKRAN, ru?: Ru): Promise<Buffer> {
  const j = joyi(ru).vol
  const d = volDarajasi(m)
  const surat = await suratOqi(m.photo, j.surat, Z)
  const matn = await qatlam(
    <Varaq>
      <Ism Z={Z} j={j.familiya} matn={katta(m.lastName ?? '')} eni={340} kr={ru?.ism?.f} />
      <Ism Z={Z} j={j.ism} matn={katta(m.firstName ?? '')} eni={340} kr={ru?.ism?.i} />
      <Ism Z={Z} j={j.ota} matn={katta(m.patronymic || '—')} eni={340} kr={ru?.ism?.o} />
      <Qator Z={Z} j={j.tugilgan} matn={nuqtali(m.birthDate)} />
      <Qator Z={Z} j={j.yonalish} matn={ruQiymat((d === 'lider' && m.team) || m.direction || '', ru).toLocaleUpperCase('ru')} eni={300} />
      <Qator Z={Z} j={j.raqam} matn={m.certNo ?? ''} />
      <Qator Z={Z} j={j.berilgan} matn={nuqtali(m.certIssuedAt)} ong />
      <Qator Z={Z} j={j.amal} matn={nuqtali(m.certValidUntil)} ong />
    </Varaq>,
    Z,
  )
  return sharp(shablon('vol', d, Z, ru))
    .composite([...(surat ? [{ input: surat, left: Math.round(j.surat.x * Z), top: Math.round(j.surat.y * Z) }] : []), { input: qrRasm(m.certCode ?? '', Math.round(j.qr.w * Z)), left: Math.round(j.qr.x * Z), top: Math.round(j.qr.y * Z) }, { input: matn }])
    .png({ compressionLevel: 1 })
    .toBuffer()
}

const oldi = (h: Hujjat, Z = EKRAN) => (h.tur === 'azo' ? old(h.m, Z, h.ru) : h.tur === 'volontyor' ? volOld(h.m, Z, h.ru) : rahbarOld(h.m, Z, h.ru))

/** Orqa tomoni */
async function orqa({ tur, m, ru }: Hujjat, Z = EKRAN): Promise<Buffer> {
  const j = tur === 'azo' ? joyi(ru).orqa : tur === 'volontyor' ? joyi(ru).volorqa : joyi(ru).rahbarorqa
  const matn = await qatlam(
    <Varaq>
      <Qator Z={Z} j={j.raqam} matn={m.certNo ?? ''} />
    </Varaq>,
    Z,
  )
  return sharp(tur === 'azo' ? shablon('orqa', darajasi(m), Z, ru) : tur === 'volontyor' ? shablon('volorqa', volDarajasi(m), Z, ru) : shablon('rahbarorqa', m.post, Z, ru))
    .composite([...(tur === 'volontyor' ? [] : [{ input: qrRasm(m.certCode ?? '', Math.round(j.qr.w * Z)), left: Math.round(j.qr.x * Z), top: Math.round(j.qr.y * Z) }]), { input: matn }])
    .png({ compressionLevel: 1 })
    .toBuffer()
}

/** Stori plakati, 1080 × 1920: guvohnomaning old tomoni o‘zgarishsiz markazda. Ruscha ko‘rinishda atrofidagi yozuvlar ham ruscha */
async function plakat(h0: Hujjat): Promise<Buffer> {
  const [tur, nom] = h0.tur === 'azo' ? ['plakat', darajasi(h0.m)] : h0.tur === 'volontyor' ? ['volplakat', volDarajasi(h0.m)] : ['rahbarplakat', h0.m.post]
  const j = joyi(h0.ru)[tur].karta
  const w = Math.round(j.w)
  const h = Math.round(j.h)
  const burchak = Buffer.from(`<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="35"/></svg>`)
  const karta = await sharp(await oldi(h0)).resize(w, h, { fit: 'fill' }).composite([{ input: burchak, blend: 'dest-in' }]).png().toBuffer()
  return sharp(shablon(tur, nom, EKRAN, h0.ru)).composite([{ input: karta, left: Math.round(j.x), top: Math.round(j.y) }]).jpeg({ quality: 92, chromaSubsampling: '4:4:4' }).toBuffer()
}

/** Chop etish uchun ikkala tomon, 762 dpi */
async function bosma(h: Hujjat) {
  const jpeg = async (b: Buffer) => ({ jpeg: await sharp(b).flatten({ background: '#fff' }).withMetadata({ density: 762 }).jpeg({ quality: 97, chromaSubsampling: '4:4:4' }).toBuffer(), w: W * BOSMA, h: H * BOSMA })
  const o = await jpeg(await oldi(h, BOSMA))
  const r = await jpeg(await orqa(h, BOSMA))
  return [o, r] as [typeof o, typeof r]
}
const sarlavha = (h: Hujjat) => `${h.tur === 'azo' ? 'A’zolik guvohnomasi' : h.tur === 'volontyor' ? 'Volontyor guvohnomasi' : lavozim(h.m.post).bosh} ${h.m.certNo}`

const web = (b: Buffer) => sharp(b).webp({ quality: 88 }).toBuffer()

/** Telegramga birinchi boradigan rasm: guvohnomaning old tomoni */
export const kartaJpeg = async (h: Hujjat) => sharp(await oldi(h)).flatten({ background: '#fff' }).jpeg({ quality: 92 }).toBuffer()
/** Bosma nusxasi bir marta chiziladi, undan ikkala PDF yig‘iladi */
export async function ikkiPdf(h: Hujjat): Promise<{ karta: Buffer; a4: Buffer }> {
  const b = await bosma(h)
  return { karta: kartaPdf(b, sarlavha(h)), a4: a4Pdf(b, sarlavha(h)) }
}
export const storiJpeg = (h: Hujjat) => plakat(h)

/** Fayl nomi → chizuvchi va turi. Nomlar havolada ishlatiladi. */
export const FAYLLAR: Record<string, { tur: string; chiz: (h: Hujjat) => Promise<Buffer> }> = {
  'old.webp': { tur: 'image/webp', chiz: async (h) => web(await oldi(h)) },
  'orqa.webp': { tur: 'image/webp', chiz: async (h) => web(await orqa(h)) },
  'guvohnoma.pdf': { tur: 'application/pdf', chiz: async (h) => kartaPdf(await bosma(h), sarlavha(h)) },
  'guvohnoma-a4.pdf': { tur: 'application/pdf', chiz: async (h) => a4Pdf(await bosma(h), sarlavha(h)) },
  'stori.jpg': { tur: 'image/jpeg', chiz: storiJpeg },
}
