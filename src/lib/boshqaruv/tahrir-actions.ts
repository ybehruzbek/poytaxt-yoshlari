'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'

import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { boshqaGuvohnoma, tahrirSaqla, tahrirTekshir, tahrirXabari } from '@/lib/guvohnoma/tahrir'
import { malumotOl, ozgarishlar, type TahrirMalumot } from '@/lib/guvohnoma/tahrir-matn'
import { birmaBir } from '@/lib/guvohnoma/takror'
import { logError } from '@/lib/log-error'

import { getPayloadClient, getUser } from './auth'
import { isId } from './guard'
import { ruxsatYoq } from './ruxsat'
import { qayd } from './jurnal'

type R = { ok: boolean; message: string }
const IZOH_MAX = 500

/** Xodim a’zoning guvohnomasidagi xatoni tuzatadi: raqami o‘zgarmaydi, a’zoga botda nima o‘zgargani tushuntiriladi. `asl` — xodim ko‘rib turgan ma’lumot */
export async function guvohnomaTahrir(id: number, asl: TahrirMalumot, yangi: TahrirMalumot, izoh: string): Promise<R> {
  const user = await getUser()
  if (user?.role !== 'admin' && user?.role !== 'operator') return { ok: false, message: await ruxsatYoq() }
  if (!isId(id) || !asl || !yangi || typeof izoh !== 'string' || izoh.length > IZOH_MAX) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  try {
    const t = await tahrirTekshir(yangi)
    if ('xato' in t) return { ok: false, message: t.xato }
    const payload = await getPayloadClient()
    const r = await birmaBir(async (): Promise<R> => {
      const m = await payload.findByID({ collection: 'memberships', id, depth: 0, overrideAccess: true, disableErrors: true })
      if (!m?.certNo || guvohnomaHolati(m, bugunSana()) === 'bekor') return { ok: false, message: 'Guvohnoma topilmadi yoki bekor qilingan.' }
      if (ozgarishlar(malumotOl(asl), m).length) return { ok: false, message: 'Ma’lumot shu orada o‘zgargan. Sahifani yangilab, qaytadan tuzating.' }
      const boshqa = await boshqaGuvohnoma(payload, id, t.data)
      if (boshqa) return { ok: false, message: `Shu ism va tug‘ilgan sana bilan boshqa guvohnoma bor: ${boshqa.certNo}.` }
      const l = await tahrirSaqla(payload, m, t.data)
      if (!l.length) return { ok: false, message: 'Hech narsa o‘zgarmadi.' }
      after(() => tahrirXabari(m, l, 'kengash', izoh.trim()))
      await qayd('memberships', id, 'Guvohnoma ma’lumoti tuzatildi', izoh || undefined)
      return { ok: true, message: m.tgChat ? 'Guvohnoma tuzatildi, a’zoga xabar yuborilmoqda' : 'Guvohnoma tuzatildi. A’zoda Telegram yo‘q, unga o‘zingiz xabar bering' }
    })
    revalidatePath('/boshqaruv/kiruvchi', 'layout')
    return r
  } catch (e) {
    logError('tahrir', e)
    return { ok: false, message: 'Saqlab bo‘lmadi. Qayta urinib ko‘ring.' }
  }
}
