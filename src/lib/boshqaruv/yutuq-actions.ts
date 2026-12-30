'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'

import { RAD_SABABI } from '@/lib/kabinet/yutuq-turi'
import { logError } from '@/lib/log-error'
import { SITE } from '@/lib/seo'
import { xabarBer } from '@/lib/tgchat/guvohnoma'

import { getPayloadClient, getUser } from './auth'
import { isId } from './guard'
import { ruxsatYoq } from './ruxsat'
import { qayd } from './jurnal'

/** Yutuqni rad etish: sabab majburiy, u odamga Telegram orqali boradi va kabinetida turadi */
export async function yutuqRad(id: number, sabab: string, matn: string): Promise<{ ok: boolean; message: string }> {
  const user = await getUser()
  if (user?.role !== 'admin' && user?.role !== 'operator') return { ok: false, message: await ruxsatYoq() }
  if (!isId(id) || typeof sabab !== 'string' || typeof matn !== 'string') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const reason = sabab === 'boshqa' ? matn.replace(/\s+/g, ' ').trim() : RAD_SABABI.find((r) => r.v === sabab)?.t
  if (!reason || reason.length < 5 || reason.length > 200) return { ok: false, message: 'Sababni tanlang yoki 5–200 belgi bilan yozing.' }
  try {
    const p = await getPayloadClient()
    const y = await p.update({ collection: 'achievements', id, data: { status: 'rad', reason, decidedAt: new Date().toISOString() }, depth: 0, overrideAccess: true })
    after(() => xabarBer(y.chat as number, `Kengash tasdiqlamadi: ${y.title}.\nSababi: ${reason.replace(/\.$/, '')}.\n\nKabinetda uni o‘chirib, to‘g‘ri dalil bilan qaytadan qo‘shishingiz mumkin. Savolingiz bo‘lsa, shu yerga yozing.`, [{ text: 'Kabinet', url: `${SITE}/uz/kabinet/yutuqlarim` }]))
    revalidatePath('/boshqaruv/kiruvchi', 'layout')
    revalidatePath('/boshqaruv')
    await qayd('achievements', id, 'Rad etildi', sabab === 'boshqa' ? matn : undefined)
    return { ok: true, message: 'Rad etildi, sababi odamga yuborildi' }
  } catch (e) {
    logError('yutuq-rad', e)
    return { ok: false, message: 'Saqlab bo‘lmadi. Qayta urinib ko‘ring.' }
  }
}
