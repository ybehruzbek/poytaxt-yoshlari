import 'server-only'

import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { ImageResponse } from 'next/og'
import sharp from 'sharp'

import { toYangiAlifbo } from '@/lib/alifbo'
import { navbatda } from '@/lib/guvohnoma/navbat'

import { odamdan } from '../rasm'
import { faslOl, haftaKuni, nechaYosh, OYLAR, type TJins, type Toifa } from './umumiy'

/**
 * Tug‘ilgan kun tabriknomasi, 1080 × 1920: tayyor fon (fon/{toifa}-{fasl}-{jins}.webp, matni va bezagi bilan) ustiga odamning ismi,
 * yoshi va sanasi yoziladi. Hammasi yangi alifboda chiqadi, bazada joriy alifboda turadi. Fonlar va qolyozma.json dizayn papkasidagi
 * `server.py` bilan tayyorlanadi (docs/tabriknoma.md).
 */
const ASOS = path.join(process.cwd(), 'src/lib/tabrik/tugilgan')
type Rang = { ism: string; yosh: string; chiziq: string; ong: number; eni: number }
const ERKAK: Record<Toifa, Rang> = {
  azo: { ism: '#a8743a', yosh: '#1d2f55', chiziq: '#b57f42', ong: 956, eni: 610 },
  koordinator: { ism: '#a5772f', yosh: '#15473a', chiziq: '#b08339', ong: 956, eni: 596 },
  fakultet: { ism: '#a8743a', yosh: '#641b2f', chiziq: '#e6c48f', ong: 956, eni: 596 },
  yetakchi: { ism: '#e3bd88', yosh: '#f5e6cc', chiziq: '#dfb67f', ong: 944, eni: 596 },
}
/** Ayollarnikida sana va yosh rangi: a’zolarda faslga qarab, lavozimlarda doim bir xil */
const AYOL: Record<Exclude<Toifa, 'azo'>, string> = { koordinator: '#154d3e', fakultet: '#701a30', yetakchi: '#1d2f5a' }
const AZO_AYOL = { qish: '#7a1f35', bahor: '#962d58', yoz: '#18544a', kuz: '#702e12' }
const ISM_AYOL = '#b07636'
const TOQ = '#3b2b30'

type Fayl = { name: string; data: Buffer; weight: 400 | 600 | 700 | 800; style: 'normal' }
let shriftlar: Promise<Fayl[]> | null = null
const shrift = () =>
  (shriftlar ??= Promise.all(
    ([['GreatVibes', 'GreatVibes', 400], ['Playfair', 'Playfair-Regular', 400], ['Playfair', 'Playfair-SemiBold', 600], ['Playfair', 'Playfair-Bold', 700], ['Playfair', 'Playfair-ExtraBold', 800]] as const).map(async ([name, f, weight]) => ({ name, data: await readFile(path.join(ASOS, `shrift/${f}.ttf`)), weight, style: 'normal' as const })),
  ).catch((e) => {
    shriftlar = null
    throw e
  }))
type Yol = { d: string; en: number }
type Qolyozma = { kun: Yol[]; oy: Yol[]; olcham: Record<string, [l: number, r: number, ex: number, ey: number]> }
let qolyozma: Promise<Qolyozma> | null = null
const yozuvlar = () =>
  (qolyozma ??= readFile(path.join(ASOS, 'qolyozma.json'), 'utf8')
    .then((x) => JSON.parse(x) as Qolyozma)
    .catch((e) => {
      qolyozma = null
      throw e
    }))

/** Shriftlarda tutuq belgisi ’ ko‘rinishida bor */
const yangi = (s: string) => toYangiAlifbo(s).replaceAll('\u02BC', '’')
const KATTA = (s: string) => yangi(s).toUpperCase()
const chiz = async (bola: React.ReactElement, width: number, height: number) => Buffer.from(await new ImageResponse(bola, { width, height, fonts: await shrift() }).arrayBuffer())

type Qatlam = { input: Buffer; left: number; top: number }
const FS = 120
const YON = 200
const TEPA = 60
/** Ism katta o‘lchamda chiziladi, keyin joyiga qarab kichraytiriladi: uzun ism ham sig‘adi. `chiziq` — harf o‘lchamiga nisbatan yozuv chizig‘i */
async function ism(t: string, o: { shrift: string; vazn: 400 | 700; rang: string; fs: number; eni: number; tepa: number; chiziq: number; ichki: number; /** ingichka qo‘lyozma biroz qalinlashtiriladi */ qalin?: number } & ({ ong: number } | { orta: number })): Promise<Qatlam> {
  const W = 2 * YON + 400 + [...t].length * 90
  const H = FS * 2 + TEPA
  const png = await chiz(<div style={{ display: 'flex', width: '100%', height: '100%', justifyContent: 'flex-end', alignItems: 'flex-start', paddingRight: YON, paddingTop: TEPA, fontFamily: o.shrift, fontWeight: o.vazn, fontSize: FS, lineHeight: 1, whiteSpace: 'nowrap', color: o.rang, ...(o.qalin ? { WebkitTextStroke: `${o.qalin}px ${o.rang}` } : {}) }}>{t}</div>, W, H)
  const { info } = await sharp(png).trim({ background: '#00000000', threshold: 1 }).toBuffer({ resolveWithObject: true })
  const left = -(info.trimOffsetLeft ?? 0)
  const k = Math.min(o.fs / FS, o.eni / info.width)
  const w = Math.round(info.width * k)
  const input = await sharp(png).extract({ left, top: 0, width: info.width, height: H }).resize(w, Math.round(H * k), { fit: 'fill' }).png({ compressionLevel: 1 }).toBuffer()
  const x = 'orta' in o ? o.orta - w / 2 : o.ong + (left + info.width - (W - YON)) * k - w
  return { input, left: Math.round(x), top: Math.round(o.tepa + k * FS * o.chiziq - k * (TEPA + FS * o.ichki)) }
}

/** Yon tomondagi oltin qo‘lyozma: “2-yanvar” va uni qog‘ozning tepasi hamda pastiga ulaydigan chiziq */
async function qolyozmaSana(tug: string, rang: string): Promise<Qatlam> {
  const q = await yozuvlar()
  const [oy, kun] = [Number(tug.slice(5, 7)), Number(tug.slice(8, 10))]
  const [l, r, jx, jy] = q.olcham[tug.slice(5)]
  const X = 196
  const E = Math.min(190, 700 / (r - l))
  const y0 = 900 + ((r + l) / 2) * E
  const sy = y0 - l * E
  const [ex, ey] = [X + jy * E, y0 - jx * E]
  const ln = /[ln]$/.test(OYLAR[oy - 1])
  const p = (v: number) => v.toFixed(1)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="330" height="1716"><g fill="none" stroke="${rang}" stroke-width="${p(E * 0.043)}" stroke-linecap="round"><path d="M${X + 22} 1664C${X + 34} 1530 ${X - 52} ${p((1690 + sy) / 2)} ${X - 26} ${p(sy + 34)}"/><path d="M${p(ex)} ${p(ey + 4)}C${p(ln ? ex : ex - 26)} ${p(ey - 95)} ${p(ex - 46)} ${p(ey * 0.45)} ${p(ex - 18)} -12"/></g><g transform="translate(${X} ${p(y0)}) rotate(-90) scale(${(E / 1000).toFixed(5)})" fill="${rang}"><path d="${q.kun[kun - 1].d}"/><path transform="translate(${q.kun[kun - 1].en} 0)" d="${q.oy[oy - 1].d}"/></g></svg>`
  return { input: await sharp(Buffer.from(svg)).png({ compressionLevel: 1 }).toBuffer(), left: 58, top: 96 }
}

async function erkaklar(t: string, toifa: Toifa, yosh: number, tug: string): Promise<Qatlam[]> {
  const r = ERKAK[toifa]
  const belgi = chiz(
    <div style={{ display: 'flex', width: '100%', height: '100%', justifyContent: 'flex-end', alignItems: 'baseline', paddingTop: 20, paddingRight: 46, lineHeight: 1 }}>
      <div style={{ display: 'flex', fontFamily: 'Playfair', fontWeight: 700, fontSize: 132, letterSpacing: '-0.03em', color: r.ism }}>{String(yosh)}</div>
      <div style={{ display: 'flex', fontFamily: 'GreatVibes', fontWeight: 400, fontSize: 88, marginLeft: -9, position: 'relative', top: 13, color: r.yosh }}>yoş{/* imlo-ok: rasmda yangi alifbo */}</div>
    </div>,
    500,
    220,
  )
  return Promise.all([
    qolyozmaSana(tug, r.chiziq),
    belgi.then((input) => ({ input, left: r.ong - 460, top: 310 })),
    ism(t, { shrift: 'GreatVibes', vazn: 400, rang: r.ism, fs: 84, eni: r.eni, ong: r.ong, tepa: 805, chiziq: 0.775, ichki: 0.725, qalin: 1 }),
  ])
}

async function ayollar(t: string, toifa: Toifa, yosh: number, tug: string, sana: string): Promise<Qatlam[]> {
  const rang = toifa === 'azo' ? AZO_AYOL[faslOl(tug)] : AYOL[toifa]
  const yon = { display: 'flex', justifyContent: 'center', alignItems: 'baseline', width: 226, height: 57, borderTop: `1.5px solid ${TOQ}`, borderBottom: `1.5px solid ${TOQ}` } as const
  const qator = chiz(
    <div style={{ display: 'flex', width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center', gap: 22, fontFamily: 'Playfair', color: TOQ }}>
      <div style={{ ...yon, paddingTop: 11, fontSize: 23, letterSpacing: '0.16em', paddingLeft: 4, lineHeight: 1.333 }}>{KATTA(haftaKuni(tug, sana))}</div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 150 }}>
        <div style={{ display: 'flex', fontSize: 22, letterSpacing: '0.16em', paddingLeft: 4, lineHeight: 1.1 }}>{KATTA(OYLAR[Number(tug.slice(5, 7)) - 1])}</div>
        <div style={{ display: 'flex', fontSize: 66, fontWeight: 800, lineHeight: 1, color: rang }}>{String(Number(tug.slice(8, 10)))}</div>
      </div>
      <div style={{ ...yon, paddingTop: 2, color: rang, fontWeight: 600, fontSize: 25 }}>
        <div style={{ display: 'flex', fontWeight: 800, fontSize: 42, lineHeight: 1.12 }}>{String(yosh)}</div>
        <div style={{ display: 'flex', letterSpacing: '0.16em', marginLeft: 11 }}>YOŞ{/* imlo-ok: rasmda yangi alifbo */}</div>
      </div>
    </div>,
    800,
    92,
  )
  return Promise.all([
    qator.then((input) => ({ input, left: 140, top: 827 })),
    ism(t, { shrift: 'Playfair', vazn: 700, rang: ISM_AYOL, fs: 66, eni: 760, orta: 540, tepa: 728, chiziq: 0.99, ichki: 0.9155 }),
  ])
}

export type TugilganOdam = { ism: string; ota: string; tug: string; toifa: Toifa; jins: TJins }
/** `sana` — tabriklanadigan kun: yosh va hafta kuni shu yil bo‘yicha */
export const tugilganRasmi = (o: TugilganOdam, sana: string, yol: 'fon' | 'surat' = 'fon'): Promise<Buffer> =>
  navbatda(async () => {
    const x = odamdan({ ism: o.ism, ota: o.ota })
    const t = `${yangi(`${x.ism} ${x.ota}`.trim())}!`
    const yosh = nechaYosh(o.tug, sana)
    return sharp(path.join(ASOS, `fon/${o.toifa}-${faslOl(o.tug)}-${o.jins}.webp`))
      .composite(await (o.jins === 'erkak' ? erkaklar(t, o.toifa, yosh, o.tug) : ayollar(t, o.toifa, yosh, o.tug, sana)))
      .jpeg({ quality: 92, chromaSubsampling: '4:4:4' })
      .toBuffer()
  }, yol)
