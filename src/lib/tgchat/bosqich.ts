import 'server-only'

import { bosqichArizalari, yuqoriBosqichlar } from '@/lib/guvohnoma/bosqich'
import { bosqichHolat, FAOL_TADBIR } from '@/lib/guvohnoma/bosqich-ruxsat'
import { BOSQICH_YOPIQ, DARAJALAR, darajaNomi, guvohnomaHolati, RAHBARGA_BOSQICH } from '@/lib/guvohnoma/daraja'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { SITE } from '@/lib/seo'
import type { TgChat } from '@/payload-types'

import { db, matnYubor } from './yozish'

export const BOSQICH_BUYRUQ = /^\/bosqich(?:@\w+)?\s*$|^mening bosqichim$/i

/** “Mening bosqichim”: hozirgi bosqich va keyingisining sharti; Kengash ochgan bo‘lsa, ariza havolasi (shaxsiy havola faqat tugmada, yozishmada saqlanmaydi) */
export async function bosqichXabari(chat: TgChat): Promise<void> {
  const r = await (await db()).find({ collection: 'memberships', where: { and: [{ tgChat: { equals: chat.id } }, { certNo: { exists: true } }] }, sort: '-createdAt', limit: 5, depth: 0, pagination: false, overrideAccess: true })
  const m = r.docs.find((d) => guvohnomaHolati(d, bugunSana()) === 'haqiqiy')
  if (!m) {
    await matnYubor(chat, 'Bu Telegram hisobiga bog‘langan amaldagi a’zolik guvohnomasi topilmadi.', undefined, [{ text: 'A’zo bo‘lish', callback_data: 'f:a' }])
    return
  }
  const [keyingi] = yuqoriBosqichlar(m.level)
  const [[a], h] = await Promise.all([bosqichArizalari(m.id), bosqichHolat(m.id)])
  const ochiq = a && (a.status === 'yangi' || a.status === 'tavsiya') ? a : null
  const url = `${SITE}/uz/guvohnoma/${m.certToken}#bosqich`
  const hozir = `A’zolikning to‘rt bosqichi bor: ${DARAJALAR.map((d) => d.t).join(', ')}. Sizning bosqichingiz: ${darajaNomi(m.level)}.`
  if (a?.status === 'anketa') await matnYubor(chat, `${hozir}\n\n“${darajaNomi(a.level)}” bosqichiga arizangiz ma’qullandi. Guvohnomani olish uchun anketani to‘ldiring.`, undefined, [{ text: 'Anketani to‘ldirish', url: `${SITE}/uz/kabinet/anketa` }])
  else if (ochiq) await matnYubor(chat, `${hozir}\n\n“${darajaNomi(ochiq.level)}” bosqichiga arizangizni ${ochiq.status === 'tavsiya' ? 'oliy ta’lim tashkilotingizning yoshlar yetakchisi' : 'Kengash'} ko‘rib chiqmoqda.`, undefined, [{ text: 'Guvohnoma sahifam', url }])
  else if (h.rahbar) await matnYubor(chat, RAHBARGA_BOSQICH)
  else if (!keyingi) await matnYubor(chat, `${hozir} Bu eng yuqori bosqich.`, undefined, [{ text: 'Guvohnoma sahifam', url }])
  else if (h.ruxsat) await matnYubor(chat, `${hozir}\n\nKengash Sizga “${darajaNomi(h.ruxsat)}” bosqichiga arizani ochgan, uni ${nuqtali(h.gacha)} gacha topshiring.`, undefined, [{ text: 'Ariza topshirish', url }])
  else await matnYubor(chat, `${hozir}\n\nKeyingi bosqich: ${keyingi.t}. ${keyingi.d}${keyingi.v === 'faol' ? `\n\nHozircha ${FAOL_TADBIR} ta tadbirdan ${Math.min(FAOL_TADBIR, h.tadbir)} tasi tasdiqlangan.` : ''}\n\n${BOSQICH_YOPIQ}`)
}
