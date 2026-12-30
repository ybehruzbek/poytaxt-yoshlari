import 'server-only'

import { amaldagiYetakchi } from '@/lib/guvohnoma/rahbar'
import { kabinetBormi, kabinetMalumot } from '@/lib/kabinet/malumot'
import { kabinetChat } from '@/lib/kabinet/sessiya'
import { botNomi, botYoqilgan, havolaBoshi } from '@/lib/tgchat/api'
import { ilovaChati } from '@/lib/tgchat/ilova-sessiya'
import { db } from '@/lib/tgchat/yozish'
import { ottYozuvi } from '@/lib/yetakchi/malumot'

/** Bot ichidagi sahifalar uchun: kim ochgani, ma’lumotlari va o‘z oliy ta’lim tashkilotining yoshlar yetakchisi */
export async function ilovaOdami() {
  const bot = botYoqilgan() ? await botNomi().then((n) => `${havolaBoshi()}/${n}`, () => '') : ''
  const id = await ilovaChati()
  // kabinet boshqa hisobniki bo‘lib qolgan bo‘lsa ham, hozir Telegramda ochgan odam ustun
  const chat = id ? await (await db()).findByID({ collection: 'tg-chats', id, depth: 0, overrideAccess: true, disableErrors: true }) : await kabinetChat()
  if (!chat) return { bot, chat: null, m: null, yetakchi: null, talaba: false }
  const m = (await kabinetBormi(chat.id)) ? await kabinetMalumot(chat) : null
  const egasi = m?.amal.azo ?? m?.amal.rahbar ?? null
  const talaba = !!egasi && (!('band' in egasi) || egasi.band === 'talaba')
  const y = talaba && egasi && m?.amal.rahbar?.post !== 'yetakchi' ? await amaldagiYetakchi(egasi.place) : null
  if (!y) return { bot, chat, m, yetakchi: null, talaba }
  const img = (await ottYozuvi(egasi!.place).catch(() => null))?.leader?.img
  return { bot, chat, m, talaba, yetakchi: { ism: [y.lastName, y.firstName].join(' '), surat: img && typeof img === 'object' ? (img.sizes && 'thumb' in img.sizes ? ((img.sizes as Record<string, { url?: string | null }>).thumb?.url ?? img.url) : img.url) ?? '' : '' } }
}
