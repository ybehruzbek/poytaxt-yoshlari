import 'server-only'

import type { User } from '@/payload-types'

import { logError } from '@/lib/log-error'

import { tg, TgXato } from './api'
import { eslatmaYubor } from './stol'
import { stolBolimi, stolSonlari, xodimBolimlari } from './stol-bolim'
import { sozlamaOqi } from './stol-sozlama'
import type { Xabar } from './xodim-matn'
import { db } from './yozish'

/** Soat boshidan shuncha daqiqa ichida yuboriladi: sayt shu paytda qayta ishga tushsa ham eslatma yo‘qolmaydi, kechikib ham kelmaydi */
const OYNA = 30

/**
 * Xodimning shaxsiy suhbatiga ikki xil xabar boradi: tanlangan soatlarda kutayotganlar soni va o‘zi belgilagan bo‘limlardan
 * darhol xabar. Yangi a’zolar haqida shaxsiy xabar yuborilmaydi, u faqat guruhdagi “A’zolik” mavzusiga tushadi.
 */
export async function shaxsiyXabar(yangilar: (beri: string) => Promise<Xabar[]>, bandQil: (l: string[]) => Promise<Set<string>>, boshat: (l: string[]) => Promise<void>, hozir: Date): Promise<void> {
  const [soat, daqiqa, kun] = [hozir.getUTCHours(), hozir.getUTCMinutes(), hozir.toISOString().slice(0, 10)] // Toshkent vaqti
  if (soat >= 22 || soat < 8) return
  const xodimlar = (await (await db()).find({ collection: 'users', where: { and: [{ tgId: { exists: true } }, { tgXabar: { equals: true } }, { role: { in: ['admin', 'operator'] } }] }, limit: 20, depth: 0, pagination: false, overrideAccess: true })).docs
  if (!xodimlar.length) return
  if (daqiqa < OYNA) {
    let n: Awaited<ReturnType<typeof stolSonlari>> | null = null
    for (const x of xodimlar) {
      if (!sozlamaOqi(x.tgSozlama).vaqt.includes(soat)) continue
      const kalit = `eslatma:${x.id}:${kun}:${soat}`
      if (!(await bandQil([kalit])).size) continue
      try {
        await eslatmaYubor(x, (n ??= await stolSonlari()))
      } catch (e) {
        await xatoda(e, [kalit], boshat)
      }
    }
  }
  const darhol = xodimlar.map((x) => ({ x, l: xodimBolimlari(x).map((b) => b.k as string).filter((k) => sozlamaOqi(x.tgSozlama).darhol.includes(k)) })).filter((y) => y.l.length)
  if (!darhol.length) return
  // faqat oxirgi bir soatda tushganlari: bo‘lim endi belgilangan bo‘lsa, eskilari birdaniga kelmaydi, ularni eslatma aytadi
  const hammasi = (await yangilar(new Date(Date.now() - 3_600_000).toISOString())).filter((y) => y.qaror)
  for (const { x, l } of darhol) await darholYubor(x, hammasi.filter((y) => l.includes(y.qaror!)), bandQil, boshat)
}

/** Bitta xodimga yuborib bo‘lmasa, qolganlariniki to‘xtamaydi. Botni bloklagan xodimga qayta urinilmaydi, boshqa xatoda keyingi daqiqada yana uriniladi */
async function xatoda(e: unknown, kalitlar: string[], boshat: (l: string[]) => Promise<void>): Promise<void> {
  logError('telegram-shaxsiy', e)
  if (!(e instanceof TgXato && e.kod === 403)) await boshat(kalitlar)
}

async function darholYubor(x: User, l: Xabar[], bandQil: (l: string[]) => Promise<Set<string>>, boshat: (l: string[]) => Promise<void>): Promise<void> {
  const kalit = (k: string) => `shaxsiy:${x.id}:${k}`
  const band = await bandQil(l.map((y) => kalit(y.kalit)))
  const yangi = l.filter((y) => band.has(kalit(y.kalit)))
  if (!yangi.length) return
  const bolimlar = [...new Set(yangi.map((y) => y.qaror!))].map((k) => stolBolimi(k)!)
  const text = yangi.length === 1 ? [yangi[0].sarlavha, ...yangi[0].qatorlar.filter(Boolean)].join('\n') : `Yangi yozuvlar: ${bolimlar.map((b) => `${b.qisqa} ${yangi.filter((y) => y.qaror === b.k).length} ta`).join(', ')}.`
  try {
    await tg('sendMessage', { chat_id: x.tgId, text: text.slice(0, 3500), reply_markup: { inline_keyboard: bolimlar.map((b) => [{ text: b.t, callback_data: `s:${b.k}` }]) } })
  } catch (e) {
    await xatoda(e, [...band], boshat)
  }
}
