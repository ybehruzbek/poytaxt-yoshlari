/**
 * Suratni webp ga o'girish va o'tgan tadbirlarni e'lonlarga o'tkazish.
 * Kanal → sayt importi 2026-12-15 da foydalanuvchi talabi bilan butunlay olib tashlandi: yangiliklar faqat admin panelda yoziladi.
 */
import type { Payload } from 'payload'
import sharp from 'sharp'

import { otganTadbirlar } from './ustun'

/** Suratni webp ga ögirib (eng köpi 2400 px) Media'ga yozadi */
export async function toWebp(buf: Buffer): Promise<Buffer> {
  return sharp(buf, { limitInputPixels: 60_000_000, failOn: 'warning' })
    .rotate()
    .resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 90 })
    .toBuffer()
}

/**
 * Sanasi ötib ketgan tadbirlar eʼlonlar bölimiga ötkaziladi (“Yaqin tadbirlar”da faqat kelgusi tadbirlar turadi).
 * Taymerdan (auto.ts) chaqiriladi; nechta o‘zgargani qaytariladi.
 */
export const expireEvents = (payload: Payload): Promise<number> => otganTadbirlar(payload)
