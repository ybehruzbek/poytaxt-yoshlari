import { redirect } from 'next/navigation'

import { kabinetBormi } from '@/lib/kabinet/malumot'
import { kabinetChat, kabinetOch } from '@/lib/kabinet/sessiya'
import { ilovaChati } from '@/lib/tgchat/ilova-sessiya'

export const dynamic = 'force-dynamic'

/**
 * Telegram ichida tanilgan odam oyna ochiq turganda a’zo bo‘ldi: kabineti botni qayta ochmasdan, shu yerning o‘zida ochiladi.
 * Hisob imzolangan `tg_ilova` dan olinadi, so‘rovda hech narsa qabul qilinmaydi.
 */
export async function GET() {
  if (await kabinetChat()) redirect('/uz/kabinet') // ochiq kabinet yangilanmaydi
  const id = await ilovaChati()
  if (!id || !(await kabinetBormi(id))) redirect('/uz/ilova?yangi')
  await kabinetOch(id, false)
  redirect('/uz/kabinet')
}
