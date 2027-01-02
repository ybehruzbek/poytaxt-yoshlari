import 'server-only'

import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { ImageResponse } from 'next/og'
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import sharp from 'sharp'

import { toYangiAlifbo } from '@/lib/alifbo'
import { qrRasm, toza } from '@/lib/guvohnoma/chizish'
import { nuqtali } from '@/lib/guvohnoma/muddat'
import { pdfYasa } from '@/lib/guvohnoma/pdf'
import { olchovchi, type Olchov, satrlarga, sigdirish } from '@/lib/guvohnoma/satrlar'
import type { StudentOrg } from '@/payload-types'

import ikon from './ikon.json'
import { ga, RANG, toliqNomi, turi, yonalish } from './tur'

/**
 * Talabalar tuzilmasining guvohnomasi: tayyor fon (shablon/*.webp, scripts/tuzilma/shablon.ts) ustiga ma’lumot yoziladi.
 * O‘zbekcha matn guvohnomada yangi alifboda chiqadi, bazada joriy alifboda turadi.
 */
const ASOS = path.join(process.cwd(), 'src/lib/tuzilma')
const LOGOLAR = path.join(process.cwd(), 'private-uploads/tuzilma-logotiplari')
const y = (s: string) => toza(toYangiAlifbo(s))

let shriftlar: Promise<{ name: string; data: Buffer; weight: 500 | 600 | 700 | 800; style: 'normal' }[]> | null = null
const shrift = () => (shriftlar ??= Promise.all(([['Medium', 500], ['SemiBold', 600], ['Bold', 700], ['ExtraBold', 800]] as const).map(async ([n, weight]) => ({ name: 'M', data: await readFile(path.join(ASOS, 'shrift', `Montserrat-${n}.ttf`)), weight, style: 'normal' as const }))))
const olchov = async (w: 600 | 800): Promise<Olchov> => olchovchi((await shrift()).find((x) => x.weight === w)!.data)
/** Matn joyga sig‘adigan eng katta o‘lchamda, tayyor satrlarga bo‘linadi; sig‘masa, eng kichik o‘lchamda ortiqchasi kesiladi */
const joyla = async (s: string, w: 600 | 800, o: { eni: number; boyi: number; eng: number; kami: number; oraliq: number }) => {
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

const jpeg = async (b: Buffer, w: number, h: number, density: number) => ({ jpeg: await sharp(b).flatten({ background: '#fff' }).withMetadata({ density }).jpeg({ quality: 94, chromaSubsampling: '4:4:4' }).toBuffer(), w, h })
const web = (b: Buffer, w: number) => sharp(b).resize(w).webp({ quality: 88 }).toBuffer()

export const tuzilmaJpeg = async (o: StudentOrg) => sharp(await tuzilmaRasm(o, 2)).flatten({ background: '#fff' }).jpeg({ quality: 92 }).toBuffer()
export const tuzilmaWebp = async (o: StudentOrg) => web(await tuzilmaRasm(o, 2), 1684)
export const tuzilmaPdf = async (o: StudentOrg) => pdfYasa([await jpeg(await tuzilmaRasm(o), A4.w * 3, A4.h * 3, 288)], [{ w: 297, h: 210, joylar: [{ rasm: 0, x: 0, y: 0, w: 297, h: 210 }] }], `Guvohnoma ${o.certNo}`)
