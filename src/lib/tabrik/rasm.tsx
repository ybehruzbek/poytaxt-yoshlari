import 'server-only'

import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { ImageResponse } from 'next/og'
import sharp from 'sharp'

import { toYangiAlifbo } from '@/lib/alifbo'
import { navbatda } from '@/lib/guvohnoma/navbat'
import { ismShakli } from '@/lib/ism'

import { type Bayram, type Guruh, GURUHLAR } from './bayramlar'

/**
 * Bayram tabriknomasi, 1080 × 1920 (Instagram Stories): tayyor fon (shablon/{bayram}/{guruh}.webp) ustiga faqat murojaat yoziladi.
 * Fondagi matnlar kabi ism ham yangi alifboda chiqadi, bazada joriy alifboda turadi.
 */
const ASOS = path.join(process.cwd(), 'src/lib/tabrik')
const W = 1080

/** Matn katta o‘lchamda chiziladi, keyin joyiga qarab kichraytiriladi: uzun ism ham qirqilmaydi */
const FS = 120
const BALAND = 220
const CHIZIQ = 139

let shriftlar: Promise<{ name: string; data: Buffer; weight: 600 | 700; style: 'normal' | 'italic' }[]> | null = null
const shrift = () =>
  (shriftlar ??= Promise.all([
    readFile(path.join(ASOS, 'shrift/Cormorant-Bold.ttf')).then((data) => ({ name: 'Cormorant', data, weight: 700 as const, style: 'normal' as const })),
    readFile(path.join(ASOS, 'shrift/Cormorant-SemiBoldItalic.ttf')).then((data) => ({ name: 'CormorantKursiv', data, weight: 600 as const, style: 'italic' as const })),
  ]).catch((e) => {
    shriftlar = null
    throw e
  }))

/** Shriftda yo‘q belgilar tashlab yuboriladi (aks holda chizuvchi ularni tashqi serverdan izlaydi) */
const toza = (s: string) => s.replace(/[^\u0020-\u007E\u00A0-\u024F\u02BC\u0400-\u04FF\u2010-\u2015\u2018-\u201D]/g, '').replace(/\s+/g, ' ').trim()

/** “Odil Yusupovich”: ism va otasining ismi, familiyasiz. Ism kiritilmagan bo‘lsa — bo‘sh satr */
export const murojaatIsmi = (ism?: string | null, ota?: string | null): string => {
  const i = toza(ismShakli((ism ?? '').trim()))
  const o = toza(ismShakli((ota ?? '').trim()))
  return i ? (o && /\p{L}/u.test(o) ? `${i} ${o}` : i) : ''
}

async function yozuv(b: Bayram, guruh: Guruh, ism: string): Promise<{ input: Buffer; left: number; top: number }> {
  const j = b.joy[guruh]
  const kim = toYangiAlifbo(ism || GURUHLAR.find((g) => g.v === guruh)!.umumiy)
  const en = Math.max(1400, 700 + [...kim].length * 80)
  const r = new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', alignItems: 'baseline', paddingLeft: 40, paddingTop: 40, fontSize: FS, lineHeight: 1, whiteSpace: 'nowrap' }}>
        <div style={{ display: 'flex', fontFamily: 'CormorantKursiv', fontWeight: 600, fontStyle: 'italic', color: j.kursiv ?? b.kursiv, marginRight: FS * 0.2 }}>Hurmatli</div>
        <div style={{ display: 'flex', fontFamily: 'Cormorant', fontWeight: 700, color: j.rang }}>{`${kim}!`}</div>
      </div>
    ),
    { width: en, height: BALAND, fonts: await shrift() },
  )
  const png = Buffer.from(await r.arrayBuffer())
  const { info } = await sharp(png).trim({ background: '#00000000', threshold: 1 }).toBuffer({ resolveWithObject: true })
  const left = -(info.trimOffsetLeft ?? 0)
  const k = Math.min(j.fs / FS, j.max / info.width)
  const w = Math.round(info.width * k)
  const input = await sharp(png).extract({ left, top: 0, width: info.width, height: BALAND }).resize(w, Math.round(BALAND * k), { fit: 'fill' }).png({ compressionLevel: 1 }).toBuffer()
  return { input, left: Math.max(0, Math.min(W - w, Math.round(j.ortada ? j.x - w / 2 : j.x))), top: Math.round(j.y - CHIZIQ * k) }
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
export const tabrikRasmi = (b: Bayram, guruh: Guruh, ism: string, yol: 'fon' | 'surat' = 'fon'): Promise<Buffer> =>
  navbatda(async () =>
    sharp(fonYoli(b, guruh))
      .composite([await yozuv(b, guruh, ism)])
      .jpeg({ quality: 92, chromaSubsampling: '4:4:4' })
      .toBuffer(),
    yol,
  )
