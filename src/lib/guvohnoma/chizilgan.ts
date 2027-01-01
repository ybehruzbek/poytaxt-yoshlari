import 'server-only'

import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { logError } from '@/lib/log-error'

import { FAYLLAR } from './chizish'
import type { Hujjat } from './hujjat'
import { navbatda, navbatTola, pdfda } from './navbat'

/**
 * Chizilgan guvohnoma fayllari. Bitta fayl bir marta chiziladi, keyin tayyori beriladi: ko‘p odam birdan kirganda ham navbat to‘lib qolmaydi.
 * Kalit — guvohnoma yozuvining butun mazmuni izi: undagi istalgan narsa (ism, surat, bosqich, muddat) o‘zgarsa, yangisi chiziladi, eskisi
 * hech qachon chiqmaydi. Ruxsat va “bekor qilinganmi” tekshiruvi bundan OLDIN, har so‘rovda bajariladi.
 * Fayllar serverning vaqtinchalik papkasida, faqat shu jarayon o‘qiy oladi: zaxiraga tushmaydi, sayt yangilanganda yo‘qoladi.
 */
const SIGIM = 400 * 1024 * 1024
const tayyor = new Map<string, { yol: string; hajm: number }>()
const chizilmoqda = new Map<string, Promise<Buffer>>()
let hajm = 0
let papka: Promise<string> | null = null

export class NavbatTola extends Error {}

const izi = (h: Hujjat, fayl: string) => createHash('sha256').update(JSON.stringify([fayl, h.tur, h.m, h.ru ?? null])).digest('hex')

async function saqla(k: string, b: Buffer): Promise<void> {
  const yol = path.join(await (papka ??= mkdtemp(path.join(tmpdir(), 'guvohnoma-'))), k)
  await writeFile(yol, b, { mode: 0o600 })
  tayyor.set(k, { yol, hajm: b.length })
  hajm += b.length
  for (const [eski, x] of tayyor) {
    if (hajm <= SIGIM || eski === k) break
    tayyor.delete(eski)
    hajm -= x.hajm
    await rm(x.yol, { force: true })
  }
}

export async function chizilgan(h: Hujjat, fayl: string): Promise<Buffer> {
  const k = izi(h, fayl)
  const bor = tayyor.get(k)
  if (bor) {
    const b = await readFile(bor.yol).catch(() => null)
    if (b) {
      // oxirgi so‘ralgani oxirida turadi: joy to‘lsa, eng eskisi chiqadi
      if (tayyor.delete(k)) tayyor.set(k, bor)
      return b
    }
    if (tayyor.delete(k)) hajm -= bor.hajm
  }
  // bir xil faylni bir vaqtda so‘raganlar bitta chizishni kutadi
  const kut = chizilmoqda.get(k)
  if (kut) return kut
  // kutayotgan so‘rov deyarli joy egallamaydi: bir necha soniya kutish singan rasmdan yaxshiroq
  if (navbatTola(250)) throw new NavbatTola()
  const chiz = () => navbatda(() => FAYLLAR[fayl].chiz(h), 'karta')
  const p = (fayl.endsWith('.pdf') ? pdfda(chiz) : chiz())
    .then(async (b) => {
      await saqla(k, b).catch((e) => logError('guvohnoma-kesh', e))
      return b
    })
    .finally(() => chizilmoqda.delete(k))
  chizilmoqda.set(k, p)
  return p
}
