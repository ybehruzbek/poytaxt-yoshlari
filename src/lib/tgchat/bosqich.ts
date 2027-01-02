import 'server-only'

import { bosqichArizalari, yuqoriBosqichlar } from '@/lib/guvohnoma/bosqich'
import { DARAJALAR, darajaNomi, guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { SITE } from '@/lib/seo'
import type { TgChat } from '@/payload-types'

import { db, matnYubor } from './yozish'

export const BOSQICH_BUYRUQ = /^\/bosqich(?:@\w+)?\s*$|^mening bosqichim$/i

/** “Mening bosqichim”: hozirgi bosqich, keyingisining talabi va ariza havolasi (shaxsiy havola faqat tugmada, yozishmada saqlanmaydi) */
export async function bosqichXabari(chat: TgChat): Promise<void> {
  const r = await (await db()).find({ collection: 'memberships', where: { and: [{ tgChat: { equals: chat.id } }, { certNo: { exists: true } }] }, sort: '-createdAt', limit: 5, depth: 0, pagination: false, overrideAccess: true })
  const m = r.docs.find((d) => guvohnomaHolati(d, bugunSana()) === 'haqiqiy')
  if (!m) {
    await matnYubor(chat, 'Bu Telegram hisobiga bog‘langan amaldagi a’zolik guvohnomasi topilmadi.', undefined, [{ text: 'A’zo bo‘lish', callback_data: 'f:a' }])
    return
  }
  const [keyingi] = yuqoriBosqichlar(m.level)
  const [a] = await bosqichArizalari(m.id)
  const ochiq = a && (a.status === 'yangi' || a.status === 'tavsiya') ? a : null
  const url = `${SITE}/uz/guvohnoma/${m.certToken}#bosqich`
  const hozir = `A’zolikning to‘rt bosqichi bor: ${DARAJALAR.map((d) => d.t).join(', ')}. Sizning bosqichingiz: ${darajaNomi(m.level)}.`
  if (a?.status === 'anketa') await matnYubor(chat, `${hozir}\n\n“${darajaNomi(a.level)}” bosqichiga arizangiz ma’qullandi. Guvohnomani olish uchun anketani to‘ldiring.`, undefined, [{ text: 'Anketani to‘ldirish', url: `${SITE}/uz/kabinet/anketa` }])
  else if (ochiq) await matnYubor(chat, `${hozir}\n\n“${darajaNomi(ochiq.level)}” bosqichiga arizangizni ${ochiq.status === 'tavsiya' ? 'oliy ta’lim tashkilotingizning yoshlar yetakchisi' : 'Kengash'} ko‘rib chiqmoqda.`, undefined, [{ text: 'Guvohnoma sahifam', url }])
  else if (!keyingi) await matnYubor(chat, `${hozir} Bu eng yuqori bosqich.`, undefined, [{ text: 'Guvohnoma sahifam', url }])
  else await matnYubor(chat, `${hozir}\n\nKeyingi bosqich: ${keyingi.t}. ${keyingi.d}\n\nTalabni bajargan bo‘lsangiz, qilgan ishlaringiz va dalillar bilan ariza bering.`, undefined, [{ text: 'Bosqichga ariza berish', url }])
}
