import 'server-only'

import { kabinetBormi, kabinetMalumot } from '@/lib/kabinet/malumot'
import { kabinetChat } from '@/lib/kabinet/sessiya'
import { botNomi, botYoqilgan, havolaBoshi } from '@/lib/tgchat/api'
import { ilovaChati } from '@/lib/tgchat/ilova-sessiya'
import { db } from '@/lib/tgchat/yozish'

/** Botning bosh sahifasi uchun: kim ochgani. Kabinet ma’lumoti faqat ochiq kabinet sessiyasi bilan beriladi */
export async function ilovaOdami() {
  const bot = botYoqilgan() ? await botNomi().then((n) => `${havolaBoshi()}/${n}`, () => '') : ''
  const [id, k] = [await ilovaChati(), await kabinetChat()]
  const chat = k ?? (id ? await (await db()).findByID({ collection: 'tg-chats', id, depth: 0, overrideAccess: true, disableErrors: true }) : null)
  // oyna ochiq turganda a’zo bo‘lgan: kabineti hali ochilmagan
  const ochilsin = !k && !!id && (await kabinetBormi(id))
  return { bot, chat, ochilsin, m: k && (await kabinetBormi(k.id)) ? await kabinetMalumot(k) : null }
}
