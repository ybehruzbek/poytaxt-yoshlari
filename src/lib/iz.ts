import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { hostname } from 'node:os'
import path from 'node:path'

import { logError } from './log-error'

/**
 * Sayt jarayoni xotira xatosi (139) bilan to‘xtasa, hech qanday xabar qoldirmaydi, konteyner jurnali esa o‘chib ketadi. Shuning uchun har bir
 * nusxa doimiy diskda o‘z izini yuritadi: oxirgi marta qachon ishlagani, xotirasi va ayni paytdagi og‘ir ishlari. Keyingi nusxa odatdagidek
 * yakunlanmagan izni topsa, uni jurnalga yozadi va xodimlar guruhiga bildiradi. Izda shaxsiy ma’lumot yo‘q.
 */
export const izPapkasi = () => process.env.IZ_PAPKA || path.join(process.cwd(), 'private-uploads', 'tizim-izi')
const YURAK = 30_000
const OLIK = 3 * 60_000
const JURNAL = 'toxtashlar.log'
type Iz = { boshi: string; yurak: string; tugadi: boolean; xotira: number; ishlar: { nom: string; at: string }[]; oxirgi: string[] }

const ishlar = new Map<number, { nom: string; at: string }>()
let raqam = 0
let oxirgi: string[] = []
let fayl = ''
let boshi = ''
let tugadi = false

function yoz(): void {
  if (!fayl) return
  const iz: Iz = { boshi, yurak: new Date().toISOString(), tugadi, xotira: Math.round(process.memoryUsage().rss / 1048576), ishlar: [...ishlar.values()], oxirgi }
  try {
    writeFileSync(fayl, JSON.stringify(iz))
  } catch {
    fayl = '' // disk yozilmasa, sayt ishi to‘xtamaydi
  }
}

/** Og‘ir ish boshlandi; qaytgan funksiya u tugaganda chaqiriladi */
export function izIsh(nom: string): () => void {
  const n = ++raqam
  ishlar.set(n, { nom, at: new Date().toISOString() })
  yoz()
  return () => {
    ishlar.delete(n)
    oxirgi = [...oxirgi.slice(-4), `${nom} ${new Date().toISOString().slice(11, 19)}`]
    yoz()
  }
}

/** Kutilmaganda to‘xtagan nusxalar izi: jurnal fayliga o‘tadi va qaytadi. Ishlab turgan yoki odatdagidek yopilgan nusxa sanalmaydi */
export function toxtaganlar(papka = izPapkasi(), hozir = Date.now()): string[] {
  const l: string[] = []
  for (const f of readdirSync(papka).filter((x) => x.endsWith('.json') && path.join(papka, x) !== fayl)) {
    const yol = path.join(papka, f)
    try {
      const x = JSON.parse(readFileSync(yol, 'utf8')) as Iz
      if (hozir - Date.parse(x.yurak) < OLIK) continue
      if (!x.tugadi) {
        const qator = `${x.yurak}: boshlangan ${x.boshi}, xotira ${x.xotira} MB, bajarilayotgan ish: ${x.ishlar.map((i) => `${i.nom} (${i.at.slice(11, 19)})`).join(', ') || 'yo‘q'}, undan oldin: ${x.oxirgi.join(', ') || 'yo‘q'}`
        writeFileSync(path.join(papka, JURNAL), `${qator}\n`, { flag: 'a' })
        l.push(qator)
      }
    } catch {
      // chala yozilgan iz
    }
    rmSync(yol, { force: true })
  }
  return l
}

export function izBoshla(): void {
  const g = globalThis as { __iz?: boolean }
  if (g.__iz) return
  g.__iz = true
  try {
    mkdirSync(izPapkasi(), { recursive: true })
  } catch (e) {
    return logError('tizim-izi', e)
  }
  boshi = new Date().toISOString()
  fayl = path.join(izPapkasi(), `${hostname()}-${process.pid}.json`)
  yoz()
  setInterval(yoz, YURAK).unref()
  const yakun = () => {
    tugadi = true
    yoz()
  }
  // Next o‘zi ham shu signalda yopiladi, bu faqat belgi qo‘yadi
  process.on('SIGTERM', yakun)
  process.on('SIGINT', yakun)
  process.on('exit', yakun)
  // eski nusxa yangilanish paytida bir necha daqiqa birga ishlashi mumkin
  setInterval(() => {
    try {
      for (const q of toxtaganlar()) logError('sayt kutilmaganda to‘xtagan', new Error(q))
    } catch (e) {
      logError('tizim-izi', e)
    }
  }, OLIK + YURAK).unref()
}
