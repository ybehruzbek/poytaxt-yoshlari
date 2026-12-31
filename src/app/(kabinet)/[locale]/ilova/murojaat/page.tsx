import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { Eshik } from '@/components/ilova/Eshik'
import { MurojaatTanlash } from '@/components/ilova/MurojaatTanlash'
import type { Locale } from '@/i18n/config'
import { ilovaOdami } from '@/lib/ilova'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { absolute: 'Murojaat' }, robots: { index: false, follow: false }, referrer: 'no-referrer' }

/** Hali guvohnomasi yo‘q odam uchun mavzu tanlash; qolganlarda bu bo‘lim kabinet ichida */
export default async function MurojaatSahifa(props: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await props.params
  const L = (h: string) => `/${locale}${h}`
  const { bot, chat, m } = await ilovaOdami()
  if (!chat) return <div className="il"><Eshik bot={bot} /></div>
  if (m) redirect(L('/kabinet/xabarlar/murojaat'))
  return <div className="il"><MurojaatTanlash L={L} yetakchi={null} m={null} /></div>
}
