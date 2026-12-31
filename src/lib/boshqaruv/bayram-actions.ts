'use server'

import { revalidatePath } from 'next/cache'
import sharp from 'sharp'

import { bugunSana, sanaTogri } from '@/lib/guvohnoma/muddat'
import { navbatda, suratNavbatiTola } from '@/lib/guvohnoma/navbat'
import { logError } from '@/lib/log-error'
import { type Bayram, GURUHLAR, isGuruh, isKimga, yozuvlarOl } from '@/lib/tabrik/bayramlar'
import { bayramOl } from '@/lib/tabrik/baza'
import { boshlangan, tabrikToxtat, tasdiqlangan } from '@/lib/tabrik/yubor'

import { getPayloadClient, getUser, telegramSessiya } from './auth'
import { str } from './guard'
import { ruxsatYoq } from './ruxsat'

type R = { ok: boolean; message: string; v?: string }
const xato = (message: string): R => ({ ok: false, message })
const KUN = 86_400_000
const MUDDAT = 20
const tayyor = (message: string, v?: string): R => (revalidatePath('/boshqaruv/tabriknoma'), { ok: true, message, v })

/** Tabrik matni va rasmi minglab odamga boradi: ularni faqat parol bilan kirgan administrator o‘zgartiradi (yuborishdagi kabi) */
async function admin() {
  const user = await getUser()
  if (user?.role !== 'admin') return xato(await ruxsatYoq())
  if (await telegramSessiya()) return xato('Bayramni o‘zgartirish uchun panelga brauzerda parol bilan kiring.')
  return { user }
}
const TASDIQLANGAN = 'Yuborish tasdiqlangan yoki rejalashtirilgan. O‘zgartirish uchun avval “Kuzatuv va yuborish” bo‘limida uni to‘xtating.'

/** Panelda qo‘shilgan bayram. Kod bilan qo‘shilgani bu yerdan o‘zgarmaydi */
async function top(v: unknown): Promise<(Bayram & { id: number }) | R> {
  const a = await admin()
  if ('ok' in a) return a
  const b = await bayramOl(v)
  return b?.id ? { ...b, id: b.id } : xato('Bayram topilmadi.')
}

/** Nomi, kunlari va rasm ostidagi matn. `v` bo‘lmasa, yangi bayram yaratiladi */
export async function bayramSaqla(v: string | null, x: { t: string; dan: string; gacha: string; izoh: string; kimga: string }): Promise<R> {
  const a = await admin()
  if ('ok' in a) return a
  const { user } = a
  const nomi = str(x?.t, 80).replace(/\s+/g, ' ').trim()
  const izoh = str(x?.izoh, 900).trim()
  const [dan, gacha] = [str(x?.dan, 10), str(x?.gacha, 10)]
  const kimga = x?.kimga
  if (!isKimga(kimga)) return xato('Tabrik kimlarga borishini tanlang.')
  if (nomi.length < 3 || nomi.length > 60) return xato('Bayram nomini yozing, 3–60 belgi.')
  if (!sanaTogri(dan) || !sanaTogri(gacha)) return xato('Boshlanish va tugash kunini tanlang.')
  if (gacha < dan) return xato('Tugash kuni boshlanish kunidan oldin bo‘lmasin.')
  if ((Date.parse(gacha) - Date.parse(dan)) / KUN > MUDDAT) return xato(`Yuborish muddati ${MUDDAT} kundan oshmasin: tabrik bayram atrofida borgani ma’qul.`)
  if (gacha < bugunSana()) return xato('Tugash kuni o‘tib ketgan.')
  if (izoh.length < 3 || izoh.length > 800) return xato('Rasm ostidagi matnni yozing, 800 belgigacha.')
  try {
    const p = await getPayloadClient()
    const data = { nomi, dan, gacha, izoh, kimga }
    if (!v) {
      const d = await p.create({ collection: 'bayramlar', data: { ...data, kim: user.name }, overrideAccess: true })
      return tayyor('Bayram qo‘shildi. Endi uchta rasmni yuklang.', `b${d.id}`)
    }
    const b = await top(v)
    if ('ok' in b) return b
    if (await tasdiqlangan(b)) return xato(TASDIQLANGAN)
    await p.update({ collection: 'bayramlar', id: b.id, data, overrideAccess: true })
    return tayyor('Saqlandi.')
  } catch (e) {
    logError('bayram-saqlash', e)
    return xato('Saqlab bo‘lmadi. Qayta urinib ko‘ring.')
  }
}

const BOSHLANGAN = 'Bu guruhga yuborish boshlangan, rasm va ism joyi endi o‘zgarmaydi: hammaga bir xil tabriknoma borsin.'

/** Guruh foni: 9:16, eni kamida 1080. Serverda 1080 × 1920 ga keltiriladi */
export async function fonYukla(fd: FormData): Promise<R> {
  const b = await top(fd.get('bayram'))
  if ('ok' in b) return b
  const guruh = fd.get('guruh')
  const f = fd.get('fayl')
  if (!isGuruh(guruh) || !(f instanceof File) || !f.size) return xato('Rasmni tanlang.')
  if (f.size > 10 * 1024 * 1024) return xato('Rasm hajmi 10 MB dan oshmasin.')
  if (await boshlangan(b, guruh)) return xato(BOSHLANGAN)
  if (await tasdiqlangan(b, guruh)) return xato(TASDIQLANGAN)
  if (suratNavbatiTola()) return xato('Server band. Bir daqiqadan keyin qayta urinib ko‘ring.')
  try {
    const kelgan = Buffer.from(await f.arrayBuffer())
    const r = await navbatda(async () => {
      const m = await sharp(kelgan, { limitInputPixels: 60_000_000 }).metadata().catch(() => null)
      if (!m?.width || !m.height || !['jpeg', 'png', 'webp'].includes(m.format ?? '')) return 'JPG, PNG yoki WEBP rasm yuklang.'
      const [w, h] = (m.orientation ?? 1) >= 5 ? [m.height, m.width] : [m.width, m.height]
      if (w < 1080) return `Rasm kichik: ${w} × ${h}. Kamida 1080 × 1920 bo‘lsin.`
      if (Math.abs(w / h - 1080 / 1920) > 0.012) return `Rasm nisbati mos emas: ${w} × ${h}. Tik rasm kerak, 1080 × 1920.`
      return sharp(kelgan).rotate().resize(1080, 1920, { fit: 'fill' }).flatten({ background: '#ffffff' }).webp({ quality: 92 }).toBuffer()
    }, 'surat')
    if (typeof r === 'string') return xato(r)
    // rasm ishlanayotganda yuborish tasdiqlangan bo‘lishi mumkin
    if ((await boshlangan(b, guruh)) || (await tasdiqlangan(b, guruh))) return xato(TASDIQLANGAN)
    const p = await getPayloadClient()
    const eski = (await p.findByID({ collection: 'bayramlar', id: b.id, depth: 0, overrideAccess: true }))[guruh]
    const yangi = await p.create({ collection: 'bayram-fonlari', data: {}, file: { data: r, mimetype: 'image/webp', name: `bayram-${b.id}-${guruh}-${Date.now()}.webp`, size: r.length }, overrideAccess: true })
    await p.update({ collection: 'bayramlar', id: b.id, data: { [guruh]: yangi.id }, overrideAccess: true })
    if (typeof eski === 'number') await p.delete({ collection: 'bayram-fonlari', id: eski, overrideAccess: true }).catch((e) => logError('bayram-fon', e))
    return tayyor('Rasm yuklandi. Ism joyini belgilang.')
  } catch (e) {
    logError('bayram-fon', e)
    return xato('Rasmni yuklab bo‘lmadi. Qayta urinib ko‘ring.')
  }
}

/** Bir guruhning yozuvlari rasmi yuklangan boshqa guruhlarga ham qo‘yiladi (yuborish boshlanganlariga tegilmaydi) */
export async function joyHammaga(v: string, joy: unknown): Promise<R> {
  const b = await top(v)
  if ('ok' in b) return b
  const j = yozuvlarOl(joy)
  if (!j) return xato('Yozuvlardan biri noto‘g‘ri: matni bo‘sh yoki noma’lum maydon yozilgan.')
  const yangi = { ...b.joy }
  let n = 0
  for (const g of GURUHLAR) if (b.fon?.[g.v] && !(await boshlangan(b, g.v)) && !(await tasdiqlangan(b, g.v))) (n++, (yangi[g.v] = j))
  if (!n) return xato(TASDIQLANGAN)
  await (await getPayloadClient()).update({ collection: 'bayramlar', id: b.id, data: { joy: yangi }, overrideAccess: true })
  return tayyor(`Yozuvlar ${n} ta guruhga qo‘yildi. Har birining namunasini ko‘rib chiqing.`)
}

export async function joySaqla(v: string, guruh: string, joy: unknown): Promise<R> {
  const b = await top(v)
  if ('ok' in b) return b
  const j = yozuvlarOl(joy)
  if (!isGuruh(guruh) || !j) return xato('Yozuvlardan biri noto‘g‘ri: matni bo‘sh yoki noma’lum maydon yozilgan.')
  if (await boshlangan(b, guruh)) return xato(BOSHLANGAN)
  if (await tasdiqlangan(b, guruh)) return xato(TASDIQLANGAN)
  await (await getPayloadClient()).update({ collection: 'bayramlar', id: b.id, data: { joy: { ...b.joy, [guruh]: j } }, overrideAccess: true })
  return tayyor('Saqlandi.')
}

/** Hech kimga yuborilmagan bayram o‘chiriladi; yuborilgani hisob uchun qoladi */
export async function bayramOchir(v: string): Promise<R> {
  const b = await top(v)
  if ('ok' in b) return b
  if (await boshlangan(b)) return xato('Bu bayram tabriklari yuborilgan, hisobi saqlanib turadi.')
  try {
    const p = await getPayloadClient()
    const d = await p.findByID({ collection: 'bayramlar', id: b.id, depth: 0, overrideAccess: true })
    for (const g of GURUHLAR) await tabrikToxtat(b, g.v)
    await p.delete({ collection: 'bayramlar', id: b.id, overrideAccess: true })
    for (const g of GURUHLAR) if (typeof d[g.v] === 'number') await p.delete({ collection: 'bayram-fonlari', id: d[g.v] as number, overrideAccess: true }).catch((e) => logError('bayram-fon', e))
    return tayyor('Bayram o‘chirildi.')
  } catch (e) {
    logError('bayram-ochirish', e)
    return xato('O‘chirib bo‘lmadi. Qayta urinib ko‘ring.')
  }
}
