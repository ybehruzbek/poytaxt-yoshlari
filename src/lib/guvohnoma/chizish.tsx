import 'server-only'

import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { ImageResponse } from 'next/og'
import type { CSSProperties, ReactElement } from 'react'
import sharp from 'sharp'

import { toYangiAlifbo } from '@/lib/alifbo'
import type { Membership } from '@/payload-types'

import { type Daraja, FUQAROLIK, isDaraja } from './daraja'
import { nuqtali } from './muddat'
import { a4Pdf, kartaPdf } from './pdf'
import { qrKod } from './qr'
import joy from './shablon/joy.json'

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
const SURATLAR = path.join(process.cwd(), 'private-uploads/azo-suratlari')
const SITE = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')

type Joy = { x: number; y: number; w: number; h: number; fs: number; lh: number }
const J = joy as unknown as Record<string, Record<string, Joy>>

const shablon = (tur: string, d: Daraja, Z = EKRAN) => path.join(ASOS, 'shablon', `${Z === BOSMA ? 'bosma-' : ''}${tur}-${d}.webp`)

let shriftlar: Promise<{ name: string; data: Buffer; weight: 600 | 700; style: 'normal' }[]> | null = null
const shrift = () =>
  (shriftlar ??= Promise.all(
    (['SemiBold', 'Bold'] as const).map(async (n) => ({
      name: 'Inter',
      data: await readFile(path.join(ASOS, 'shrift', `Inter-${n}.ttf`)),
      weight: n === 'Bold' ? (700 as const) : (600 as const),
      style: 'normal' as const,
    })),
  ))

/** Shriftda yo‘q belgilar tashlab yuboriladi (aks holda chizuvchi ularni tashqi serverdan izlaydi) */
const toza = (s: string) => s.replace(/[^\u0020-\u007E\u00A0-\u024F\u02B9-\u02BF\u0400-\u04FF\u2010-\u2015\u2018-\u201D\u2026]/g, '').trim()
const yangi = (s: string) => toza(toYangiAlifbo(s))
const katta = (s: string) => yangi(s).toUpperCase()

/** Bir qatorga sig‘diradigan harf o‘lchami (Inter bosh harflarining o‘rtacha kengligi bo‘yicha) */
const sigdir = (matn: string, fs: number, eni: number) => Math.max(fs * 0.5, Math.min(fs, eni / Math.max(1, [...matn].length * 0.7)))

function Qator({ Z, j, matn, eni, ong, qalin }: { Z: number; j: Joy; matn: string; eni?: number; ong?: boolean; qalin?: boolean }) {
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

/** Matn qatlami: shaffof PNG */
async function qatlam(ich: ReactElement, Z: number): Promise<Buffer> {
  const r = new ImageResponse(ich, { width: W * Z, height: H * Z, fonts: await shrift() })
  return Buffer.from(await r.arrayBuffer())
}

const Varaq = ({ children }: { children: React.ReactNode }) => (
  <div style={{ position: 'relative', display: 'flex', width: '100%', height: '100%', fontFamily: 'Inter', color: '#10243a' }}>{children}</div>
)

const darajasi = (m: Membership): Daraja => (isDaraja(m.level) ? m.level : 'azo')

async function suratOqi(m: Membership, j: Joy, Z: number): Promise<Buffer | null> {
  const id = typeof m.photo === 'object' ? m.photo?.id : m.photo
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
async function old(m: Membership, Z = EKRAN): Promise<Buffer> {
  const surat = await suratOqi(m, J.suratli.surat, Z)
  const tur = surat ? 'suratli' : 'suratsiz'
  const j = J[tur]
  const eniIsm = surat ? 226 : 400
  const fuq = FUQAROLIK.find((f) => f.v === m.citizenship) ?? FUQAROLIK[0]
  const tashkilot = yangi(m.place)
  const n = [...tashkilot].length
  const tfs = n <= 90 ? j.tashkilot.fs : n <= 130 ? 16 : 13.5
  const matn = await qatlam(
    <Varaq>
      <Qator Z={Z} j={j.familiya} matn={katta(m.lastName ?? '')} eni={eniIsm} qalin={!surat} />
      <Qator Z={Z} j={j.ism} matn={katta(m.firstName ?? '')} eni={eniIsm} qalin={!surat} />
      <Qator Z={Z} j={j.ota} matn={katta(m.patronymic || '—')} eni={eniIsm} qalin={!surat} />
      <Qator Z={Z} j={j.raqam} matn={m.certNo ?? ''} />
      <Qator Z={Z} j={j.tugilgan} matn={nuqtali(m.birthDate)} />
      <Qator Z={Z} j={j.fuqarolik} matn={katta(fuq.karta)} eni={surat ? 236 : 214} />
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
  return sharp(shablon(tur, darajasi(m), Z))
    .composite([...(surat ? [{ input: surat, left: Math.round(j.surat.x * Z), top: Math.round(j.surat.y * Z) }] : []), { input: matn }])
    .png({ compressionLevel: 1 })
    .toBuffer()
}

/** QR koddagi havola: ochiq tekshiruv sahifasi */
export const tekshiruvHavolasi = (kod: string) => `${SITE}/uz/tekshiruv/${kod}`

/** Orqa tomoni */
async function orqa(m: Membership, Z = EKRAN): Promise<Buffer> {
  const j = J.orqa
  const q = qrKod(tekshiruvHavolasi(m.certCode ?? ''))
  const n = q.length
  const tomon = Math.round(j.qr.w * Z)
  const yol = q.flatMap((r, y) => r.map((c, x) => (c ? `M${x} ${y}h1v1h-1z` : ''))).join('')
  const kod = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${tomon}" height="${tomon}" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path fill="#10243a" d="${yol}"/></svg>`)
  const matn = await qatlam(
    <Varaq>
      <Qator Z={Z} j={j.raqam} matn={m.certNo ?? ''} />
    </Varaq>,
    Z,
  )
  return sharp(shablon('orqa', darajasi(m), Z))
    .composite([{ input: kod, left: Math.round(j.qr.x * Z), top: Math.round(j.qr.y * Z) }, { input: matn }])
    .png({ compressionLevel: 1 })
    .toBuffer()
}

/** Stori plakati, 1080 × 1920: guvohnomaning old tomoni o‘zgarishsiz markazda */
async function plakat(m: Membership): Promise<Buffer> {
  const j = J.plakat.karta
  const w = Math.round(j.w)
  const h = Math.round(j.h)
  const burchak = Buffer.from(`<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="35"/></svg>`)
  const karta = await sharp(await old(m)).resize(w, h, { fit: 'fill' }).composite([{ input: burchak, blend: 'dest-in' }]).png().toBuffer()
  return sharp(shablon('plakat', darajasi(m))).composite([{ input: karta, left: Math.round(j.x), top: Math.round(j.y) }]).jpeg({ quality: 92, chromaSubsampling: '4:4:4' }).toBuffer()
}

/** Chop etish uchun ikkala tomon, 762 dpi */
async function bosma(m: Membership) {
  const jpeg = async (b: Buffer) => ({ jpeg: await sharp(b).flatten({ background: '#fff' }).withMetadata({ density: 762 }).jpeg({ quality: 97, chromaSubsampling: '4:4:4' }).toBuffer(), w: W * BOSMA, h: H * BOSMA })
  const o = await jpeg(await old(m, BOSMA))
  const r = await jpeg(await orqa(m, BOSMA))
  return [o, r] as [typeof o, typeof r]
}
const sarlavha = (m: Membership) => `A’zolik guvohnomasi ${m.certNo}`

const web = (b: Buffer) => sharp(b).webp({ quality: 88 }).toBuffer()

/** Fayl nomi → chizuvchi va turi. Nomlar havolada ishlatiladi. */
export const FAYLLAR: Record<string, { tur: string; chiz: (m: Membership) => Promise<Buffer> }> = {
  'old.webp': { tur: 'image/webp', chiz: async (m) => web(await old(m)) },
  'orqa.webp': { tur: 'image/webp', chiz: async (m) => web(await orqa(m)) },
  'guvohnoma.pdf': { tur: 'application/pdf', chiz: async (m) => kartaPdf(await bosma(m), sarlavha(m)) },
  'guvohnoma-a4.pdf': { tur: 'application/pdf', chiz: async (m) => a4Pdf(await bosma(m), sarlavha(m)) },
  'stori.jpg': { tur: 'image/jpeg', chiz: plakat },
}
