import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { Kabinet } from '@/components/kabinet/Kabinet'
import { Kirish } from '@/components/kabinet/Kirish'
import { BOLIMLAR } from '@/components/kabinet/bolimlar'
import { PageCrumbs } from '@/components/site/PageCrumbs'
import { TgFayl } from '@/components/telegram/TgFayl'
import { TgKirish } from '@/components/telegram/TgKirish'
import type { Locale } from '@/i18n/config'
import { kabinetMalumot } from '@/lib/kabinet/malumot'
import { kabinetChat, yangiKirgan } from '@/lib/kabinet/sessiya'

import '../../../azolik.css'
import '../../../guvohnoma.css'
import '../../../kabinet.css'
import '@/components/telegram/telegram.css'

const ICH: Record<string, string> = { yetakchi: 'Yetakchim bilan suhbat', kengash: 'Kengash bilan suhbat', murojaat: 'Murojaat', yangi: 'Yetakchimga murojaat' }
export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { absolute: 'Shaxsiy kabinet' }, robots: { index: false, follow: false }, referrer: 'no-referrer' }

/** A’zo, volontyor va yetakchilarning shaxsiy kabineti. Kirilmagan bo‘lsa — kirish oynasi */
export default async function KabinetRoute(props: { params: Promise<{ locale: Locale; bolim?: string[] }> }) {
  const { locale, bolim } = await props.params
  const b = BOLIMLAR.find((x) => x.v === (bolim?.[0] ?? ''))
  const ich = bolim?.[1] ?? ''
  if (!b || (bolim?.length ?? 0) > 2 || (ich && !(b.v === 'xabarlar' && /^(yetakchi|kengash|murojaat|yangi|m\d{1,9})$/.test(ich)) && !(b.v === 'tadbirlar' && /^t\d{1,9}$/.test(ich)))) notFound()
  const chat = await kabinetChat()
  return (
    <div className="az gv kbn">
      <header className="pg-head">
        <div className="wrap">
          <PageCrumbs locale={locale} path="/kabinet" extra={[{ label: 'Shaxsiy kabinet', href: b.v ? '/kabinet' : undefined }, ...(chat && b.v ? [{ label: b.t, href: ich ? `/kabinet/${b.v}` : undefined }] : []), ...(chat && ich ? [{ label: ICH[ich] ?? (b.v === 'tadbirlar' ? 'Tadbir' : 'Murojaat') }] : [])]} />
          <h1 className="h2 pg-title">{chat && ich ? (ICH[ich] ?? (b.v === 'tadbirlar' ? 'Tadbir' : 'Murojaat')) : chat && b.v ? b.t : 'Shaxsiy kabinet'}</h1>
        </div>
      </header>
      <section className="sec gv-sec">
        <div className="wrap">
          <TgKirish tur="kabinet" ochiq={!!chat} />
          <TgFayl />
          {chat ? <Kabinet locale={locale} b={b.v} m={await kabinetMalumot(chat)} yangi={await yangiKirgan()} ich={ich} /> : <Kirish locale={locale} />}
        </div>
      </section>
    </div>
  )
}
