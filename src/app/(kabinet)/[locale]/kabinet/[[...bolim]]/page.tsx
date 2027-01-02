import { botNomi, havolaBoshi } from '@/lib/tgchat/api'
import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'

import { Kabinet } from '@/components/kabinet/Kabinet'
import { Kirish } from '@/components/kabinet/Kirish'
import { BOLIMLAR } from '@/components/kabinet/bolimlar'
import { TilTanlov } from '@/components/site/TilTanlov'
import { TgKirish } from '@/components/telegram/TgKirish'
import type { Locale } from '@/i18n/config'
import { amaldagi } from '@/lib/guvohnoma/rahbar'
import { sessiyaEgasi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { kabinetMalumot } from '@/lib/kabinet/malumot'
import { kabinetChat, yangiKirgan } from '@/lib/kabinet/sessiya'

const ICH: Record<string, string> = { yetakchi: 'Yetakchim bilan suhbat', kengash: 'Kengash bilan suhbat', murojaat: 'Nima haqida yozmoqchisiz?', yangi: 'Yetakchimga murojaat' }
export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { absolute: 'Shaxsiy kabinet' }, robots: { index: false, follow: false }, referrer: 'no-referrer' }

/** A’zo, volontyor va yetakchilarning shaxsiy kabineti. Kirilmagan bo‘lsa — kirish oynasi */
export default async function KabinetRoute(props: { params: Promise<{ locale: Locale; bolim?: string[] }> }) {
  const { locale, bolim } = await props.params
  const b = BOLIMLAR.find((x) => x.v === (bolim?.[0] ?? ''))
  const ich = bolim?.[1] ?? ''
  if (!b || (bolim?.length ?? 0) > 2 || (ich && !(b.v === 'xabarlar' && /^(yetakchi|kengash|murojaat|yangi|m\d{1,9})$/.test(ich)) && !(b.v === 'tadbirlar' && /^t\d{1,9}$/.test(ich)) && !(b.v === 'tuzilmam' && /^(ariza(-\d{1,9})?|t\d{1,9}(-(yangilik|kengash|malumot))?)$/.test(ich)))) notFound()
  const chat = await kabinetChat()
  if (!chat)
    return (
      <main className="kir">
        <div className="kir__k">
          <TilTanlov />
          <TgKirish tur="kabinet" />
          {b.v === 'tuzilmam' && (
            <section className="kir__tz">
              <h2>Tuzilmani ro‘yxatdan o‘tkazish</h2>
              <p>Ittifoq a’zosi bo‘lish shart emas. Botga kiring, shakl shu yerning o‘zida ochiladi.</p>
              <a className="btn btn-primary" href={`${havolaBoshi()}/${await botNomi().catch(() => 'yoshkent_uz_bot')}?start=tuzilma`}>Telegram orqali boshlash</a>
            </section>
          )}
          <Kirish locale={locale} />
        </div>
      </main>
    )
  // yetakchining bosh sahifasi bitta: ID kartasi ham, tashkiloti ham o‘sha yerda
  const y = b.v === '' ? await sessiyaEgasi() : null
  if (y && amaldagi(y)) redirect(`/${locale}/yetakchi`)
  const nomi = ich ? (ICH[ich] ?? (b.v === 'tadbirlar' ? 'Tadbir' : b.v === 'tuzilmam' ? (ich.startsWith('ariza') ? 'Tuzilmani ro‘yxatdan o‘tkazish' : 'Tuzilma') : 'Murojaat')) : b.t
  return (
    <Kabinet locale={locale} b={b.v} m={await kabinetMalumot(chat)} yangi={await yangiKirgan()} ich={ich} nomi={nomi}>
      <TgKirish tur="kabinet" ochiq />
    </Kabinet>
  )
}
