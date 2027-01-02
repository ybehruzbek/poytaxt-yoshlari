import 'server-only'

import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { ImageResponse } from 'next/og'
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import sharp from 'sharp'

import { toYangiAlifbo } from '@/lib/alifbo'
import { qrRasm, SURATLAR, toza } from '@/lib/guvohnoma/chizish'
import { nuqtali } from '@/lib/guvohnoma/muddat'
import { pdfYasa } from '@/lib/guvohnoma/pdf'
import { olchovchi, type Olchov, satrlarga, sigdirish } from '@/lib/guvohnoma/satrlar'
import type { StudentOrg, StudentOrgMember } from '@/payload-types'

import ikon from './ikon.json'
import { ga, joyi, RANG, toliqNomi, turi, yonalish } from './tur'

/**
 * Talabalar tuzilmasi, rahbari va a’zosining guvohnomalari: tayyor fon (shablon/*.webp, scripts/tuzilma/shablon.ts) ustiga ma’lumot yoziladi.
 * O‘zbekcha matn guvohnomada yangi alifboda chiqadi, bazada joriy alifboda turadi.
 */
const ASOS = path.join(process.cwd(), 'src/lib/tuzilma')
const LOGOLAR = path.join(process.cwd(), 'private-uploads/tuzilma-logotiplari')
const y = (s: string) => toza(toYangiAlifbo(s))

let shriftlar: Promise<{ name: string; data: Buffer; weight: 500 | 600 | 700 | 800; style: 'normal' }[]> | null = null
const shrift = () => (shriftlar ??= Promise.all(([['Medium', 500], ['SemiBold', 600], ['Bold', 700], ['ExtraBold', 800]] as const).map(async ([n, weight]) => ({ name: 'M', data: await readFile(path.join(ASOS, 'shrift', `Montserrat-${n}.ttf`)), weight, style: 'normal' as const }))))
const olchov = async (w: 600 | 700 | 800): Promise<Olchov> => olchovchi((await shrift()).find((x) => x.weight === w)!.data)
/** Matn joyga sig‘adigan eng katta o‘lchamda, tayyor satrlarga bo‘linadi; sig‘masa, eng kichik o‘lchamda ortiqchasi kesiladi */
const joyla = async (s: string, w: 600 | 700 | 800, o: { eni: number; boyi: number; eng: number; kami: number; oraliq: number }) => {
  const f = await olchov(w)
  const r = sigdirish(s, f, o)
  if (r && r.satr.length > 1) {
    // satrlar soni o‘zgarmaydigan eng tor joy: oxirgi satrda bitta so‘z qolib ketmaydi
    for (let eni = o.eni * 0.98; eni > o.eni * 0.5; eni *= 0.98) {
      const t = satrlarga(s, f, r.fs, eni)
      if (!t || t.length > r.satr.length) break
      r.satr = t
    }
  }
  return r ?? { fs: o.kami, satr: (satrlarga(s, f, o.kami, o.eni) ?? [s]).slice(0, Math.max(1, Math.floor(o.boyi / (o.kami * o.oraliq)))) }
}

const qatlam = async (ich: ReactElement, width: number, height: number): Promise<Buffer> => Buffer.from(await new ImageResponse(ich, { width, height, fonts: await shrift() }).arrayBuffer())
const T = ({ s, children }: { s: CSSProperties; children: ReactNode }) => <div style={{ display: 'flex', ...s }}>{children}</div>
const Satrlar = ({ l, s }: { l: string[]; s: CSSProperties }) => <div style={{ display: 'flex', flexDirection: 'column', whiteSpace: 'nowrap', ...s }}>{l.map((x, i) => <div key={i} style={{ display: 'flex' }}>{x}</div>)}</div>

const A4 = { w: 1123, h: 794 }
/** Tuzilmaning ro‘yxatdan o‘tgani haqidagi guvohnoma, A4 yotiq. Z=3 da 288 dpi */
async function tuzilmaRasm(o: StudentOrg, Z = 3): Promise<Buffer> {
  const d = yonalish(o.direction)
  const [c] = RANG[d.c]
  const qayerda = o.scope === 'shahar' ? 'Toshkent shahrida' : o.scope === 'otlararo' ? 'Toshkent shahridagi oliy ta’lim tashkilotlarida' : `${o.place}da`
  const kirish = `${qayerda} ${d.v === 'boshqa' ? '' : `${/^(IT|AI)/.test(d.t) ? d.t : d.t[0].toLowerCase() + d.t.slice(1)} yo‘nalishida `}faoliyat yuritayotgan`
  const E = 680 * Z
  const [k, nom] = await Promise.all([joyla(y(kirish), 600, { eni: 640, boyi: 48, eng: 16.5, kami: 11, oraliq: 1.44 }), joyla(y(ga(toliqNomi(o))), 800, { eni: 660, boyi: 95, eng: 43, kami: 20, oraliq: 1.1 })])
  const maydon = (x: 'flex-start' | 'center' | 'flex-end', uz: string, en: string, v: string) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: x, width: 226 * Z }}>
      <T s={{ fontSize: 11.5 * Z, color: '#55677a', marginBottom: 3 * Z, whiteSpace: 'nowrap' }}>{`${y(uz)} / ${en}`}</T>
      <T s={{ fontSize: 14.5 * Z, fontWeight: 700, whiteSpace: 'nowrap' }}>{v}</T>
    </div>
  )
  const qr = 104
  const matn = await qatlam(
    <div style={{ display: 'flex', position: 'relative', width: '100%', height: '100%', fontFamily: 'M', fontWeight: 500, color: '#10243a' }}>
      <div style={{ position: 'absolute', left: 68 * Z, top: 163 * Z, width: E, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <T s={{ fontSize: 60 * Z, lineHeight: 1, fontWeight: 800, letterSpacing: 1.8 * Z, color: '#14284a' }}>GUVOHNOMA</T>
        <div style={{ display: 'flex', alignItems: 'center', fontSize: 14.5 * Z, marginTop: 10 * Z }}>
          <T s={{}}>Certificate of registration</T>
          <div style={{ display: 'flex', width: Z, height: 14 * Z, background: '#9aa7b4', margin: `0 ${14 * Z}px` }} />
          <T s={{ fontWeight: 600 }}>{`№ ${o.certNo}`}</T>
        </div>
        <div style={{ display: 'flex', width: 190 * Z, height: 2 * Z, background: '#b8944a', marginTop: 13 * Z }} />
      </div>
      <div style={{ position: 'absolute', left: 68 * Z, top: 268 * Z, width: E, height: 278 * Z, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <Satrlar l={k.satr} s={{ alignItems: 'center', fontSize: k.fs * Z, lineHeight: 1.44, fontWeight: 500, color: '#23384f' }} />
        <Satrlar l={nom.satr} s={{ alignItems: 'center', fontSize: nom.fs * Z, lineHeight: 1.1, fontWeight: 800, letterSpacing: -0.02 * nom.fs * Z, color: c, margin: `${10 * Z}px 0 ${12 * Z}px` }} />
        <Satrlar l={[y('O‘zbekiston yoshlar ittifoqi Toshkent shahar hududiy Kengashi'), y('tomonidan ro‘yxatga olinganligi to‘g‘risida berildi.')]} s={{ alignItems: 'center', fontSize: 16.5 * Z, lineHeight: 1.44, color: '#23384f' }} />
        <Satrlar l={['This is to certify that the above organisation has been registered', 'by the Tashkent City Council of the Uzbekistan Youth Union.']} s={{ alignItems: 'center', fontSize: 12.5 * Z, lineHeight: 1.45, color: '#596a7b', marginTop: 7 * Z }} />
      </div>
      <div style={{ position: 'absolute', left: 62 * Z, top: 554 * Z, width: 692 * Z, display: 'flex', justifyContent: 'space-between', borderTop: `${Z}px solid #d5dce3`, paddingTop: 16 * Z }}>
        {maydon('flex-start', 'Tuzilma turi', 'Type', y(turi(o.kind).t))}
        {maydon('center', 'Reyestr raqami', 'Registry No.', o.certNo ?? '')}
        {maydon('flex-end', 'Ro‘yxatga olingan sana', 'Registered on', nuqtali(o.certIssuedAt))}
      </div>
      <div style={{ position: 'absolute', left: 62 * Z, top: 646 * Z, display: 'flex', flexDirection: 'column' }}>
        <Satrlar l={[y('O‘zbekiston yoshlar ittifoqi'), y('Toshkent shahar hududiy Kengashi raisi')]} s={{ fontSize: 14 * Z, lineHeight: 1.45, fontWeight: 700 }} />
        <Satrlar l={['Chairperson of the Tashkent City Council', 'of the Uzbekistan Youth Union']} s={{ fontSize: 11 * Z, lineHeight: 1.35, color: '#596a7b', marginTop: 5 * Z }} />
      </div>
      <div style={{ position: 'absolute', left: 314 * Z, top: 730 * Z, width: 188 * Z, display: 'flex', flexDirection: 'column', alignItems: 'center', fontSize: 10.5 * Z, lineHeight: 1.3, color: '#55677a' }}>
        <T s={{ whiteSpace: 'nowrap' }}>{y('QR kod bilan tasdiqlangan')}</T>
        <T s={{ fontSize: 10 * Z }}>Verified by QR code</T>
      </div>
      <T s={{ position: 'absolute', left: 554 * Z, top: 672 * Z, width: 200 * Z, justifyContent: 'flex-end', fontSize: 14 * Z, fontWeight: 700 }}>{y('Sh.M. Anvarov')}</T>
    </div>,
    A4.w * Z,
    A4.h * Z,
  )
  return sharp(path.join(ASOS, 'shablon', `tuzilma-${d.v}.webp`))
    .resize(A4.w * Z, A4.h * Z)
    .composite([{ input: matn }, { input: qrRasm(o.certCode, qr * Z), left: Math.round((408 - qr / 2) * Z), top: Math.round(622 * Z) }])
    .png({ compressionLevel: 1 })
    .toBuffer()
}

/** Logotip yoki uning o‘rnidagi yo‘nalish belgisi (doira ichida), tomoni `t` piksel */
export async function tuzilmaBelgisi(o: Pick<StudentOrg, 'direction' | 'logo'>, t: number): Promise<Buffer> {
  const f = o.logo && typeof o.logo === 'object' ? o.logo.filename : null
  const l = f ? await sharp(path.join(LOGOLAR, path.basename(f))).resize(t, t, { fit: 'contain', background: '#ffffff00' }).png().toBuffer().catch(() => null) : null
  if (l) return l
  const d = yonalish(o.direction)
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${t}" height="${t}" viewBox="0 0 46 46"><circle cx="23" cy="23" r="23" fill="${RANG[d.c][0]}"/><g transform="translate(11 11)" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ikon[d.v]}</g></svg>`)).png().toBuffer()
}

const K = { w: 1012, h: 638 }
export type KartaEgasi = { m: StudentOrgMember; o: StudentOrg; /** odamning amaldagi guvohnomasidagi surat fayli */ surat: string | null }
/** A’zo yoki rahbar kartasi. Z=2 da 600 dpi */
async function kartaRasm({ m, o, surat }: KartaEgasi, Z = 2): Promise<Buffer> {
  const rahbar = m.role === 'rahbar'
  const [nom, joy, ...ism] = await Promise.all([
    joyla(y(toliqNomi(o)), 700, { eni: 366, boyi: 54, eng: 21, kami: 13, oraliq: 1.24 }),
    joyla(y(joyi(o)), 600, { eni: 366, boyi: 62, eng: 17, kami: 12, oraliq: 1.28 }),
    ...[m.lastName, m.firstName, m.patronymic || '—'].map((s) => joyla(y(s).toLocaleUpperCase('tr').replace(/İ/g, 'I'), 800, { eni: 310, boyi: 35, eng: 30, kami: 16, oraliq: 1.1 })),
  ])
  const yorliq = (uz: string, en: string) => <T s={{ fontSize: 16 * Z, lineHeight: 1.3, color: '#4a5d70', whiteSpace: 'nowrap' }}>{`${y(uz)} / ${en}`}</T>
  const matn = await qatlam(
    <div style={{ display: 'flex', position: 'relative', width: '100%', height: '100%', fontFamily: 'M', fontWeight: 500, color: '#10243a' }}>
      {ism.map((x, i) => <T key={i} s={{ position: 'absolute', left: 334 * Z, top: (183 + i * 69) * Z, height: 35 * Z, alignItems: 'center', fontSize: x.fs * Z, fontWeight: 800, whiteSpace: 'nowrap' }}>{x.satr[0]}</T>)}
      <div style={{ position: 'absolute', left: 334 * Z, top: 382 * Z, width: 380 * Z, display: 'flex', flexDirection: 'column' }}>
        {yorliq('Tuzilmasi', 'Organisation')}
        <Satrlar l={nom.satr} s={{ fontSize: nom.fs * Z, lineHeight: 1.24, fontWeight: 700, marginBottom: 10 * Z }} />
        {yorliq('Qayerda', 'Location')}
        <Satrlar l={joy.satr} s={{ fontSize: joy.fs * Z, lineHeight: 1.28, fontWeight: 600 }} />
      </div>
      <T s={{ position: 'absolute', left: 40 * Z, top: 551 * Z, fontSize: 24 * Z, lineHeight: 1.2, fontWeight: 700 }}>{m.certNo ?? ''}</T>
      <T s={{ position: 'absolute', left: 660 * Z, top: 204 * Z, width: 240 * Z, justifyContent: 'flex-end', fontSize: 24 * Z, lineHeight: 1.2, fontWeight: 700 }}>{nuqtali(rahbar ? m.certValidUntil : m.certIssuedAt)}</T>
    </div>,
    K.w * Z,
    K.h * Z,
  )
  const [sw, sh] = [264 * Z, 352 * Z]
  const bosh = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${sw}" height="${sh}" viewBox="0 0 300 400"><rect width="300" height="400" fill="#dde6ee"/><path d="M18 400C20 334 62 312 108 296C124 290 126 280 126 262C104 244 92 214 92 178C92 128 114 98 150 98S208 128 208 178C208 214 196 244 174 262C174 280 176 290 192 296C238 312 280 334 282 400Z" fill="#9fb2c4"/></svg>`)
  const burchak = Buffer.from(`<svg width="${sw}" height="${sh}"><rect width="${sw}" height="${sh}" rx="${14 * Z}"/></svg>`)
  const kesim = (i: Buffer | string) => sharp(i).resize(sw, sh, { fit: 'cover' }).composite([{ input: burchak, blend: 'dest-in' }]).png().toBuffer()
  const rasm = (surat ? await kesim(path.join(SURATLAR, path.basename(surat))).catch(() => null) : null) ?? (await kesim(bosh))
  const q = 168
  return sharp(path.join(ASOS, 'shablon', `${rahbar ? 'rahbar' : `azo-${yonalish(o.direction).c}`}.webp`))
    .resize(K.w * Z, K.h * Z)
    .composite([
      { input: await tuzilmaBelgisi(o, 112 * Z), left: 40 * Z, top: 28 * Z },
      { input: rasm, left: 40 * Z, top: 162 * Z },
      { input: await sharp({ create: { width: (q + 16) * Z, height: (q + 16) * Z, channels: 3, background: '#fff' } }).png().toBuffer(), left: 722 * Z, top: 398 * Z },
      { input: qrRasm(m.certCode ?? '', q * Z), left: 730 * Z, top: 406 * Z },
      { input: matn },
    ])
    .png({ compressionLevel: 1 })
    .toBuffer()
}

const jpeg = async (b: Buffer, w: number, h: number, density: number) => ({ jpeg: await sharp(b).flatten({ background: '#fff' }).withMetadata({ density }).jpeg({ quality: 94, chromaSubsampling: '4:4:4' }).toBuffer(), w, h })
const web = (b: Buffer, w: number) => sharp(b).resize(w).webp({ quality: 88 }).toBuffer()

export const tuzilmaJpeg = async (o: StudentOrg) => sharp(await tuzilmaRasm(o, 2)).flatten({ background: '#fff' }).jpeg({ quality: 92 }).toBuffer()
export const tuzilmaWebp = async (o: StudentOrg) => web(await tuzilmaRasm(o, 2), 1684)
export const tuzilmaPdf = async (o: StudentOrg) => pdfYasa([await jpeg(await tuzilmaRasm(o), A4.w * 3, A4.h * 3, 288)], [{ w: 297, h: 210, joylar: [{ rasm: 0, x: 0, y: 0, w: 297, h: 210 }] }], `Guvohnoma ${o.certNo}`)
export const kartaJpeg = async (e: KartaEgasi) => sharp(await kartaRasm(e)).flatten({ background: '#fff' }).jpeg({ quality: 92 }).toBuffer()
export const kartaWebp = async (e: KartaEgasi) => web(await kartaRasm(e), 1400)
/** Karta bir tomonlama: A4 varaqda haqiqiy o‘lchamda, qirqish belgilari bilan */
export async function kartaPdf(e: KartaEgasi): Promise<Buffer> {
  const r = await jpeg(await kartaRasm(e), K.w * 2, K.h * 2, 600)
  const [w, h, x, t] = [85.6, 54, 62.2, 25]
  return pdfYasa([r], [{ w: 210, h: 297, joylar: [{ rasm: 0, x, y: t, w, h }], chiziq: [t, t + h].flatMap((q) => [[x - 8, q, x - 2, q], [x + w + 2, q, x + w + 8, q]] as [number, number, number, number][]).concat([x, x + w].flatMap((q) => [[q, t - 8, q, t - 2], [q, t + h + 2, q, t + h + 8]] as [number, number, number, number][])) }], `Guvohnoma ${e.m.certNo}`)
}
