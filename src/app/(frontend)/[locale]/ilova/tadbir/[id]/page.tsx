import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { Eshik } from '@/components/ilova/Eshik'
import { Tadbir } from '@/components/tadbir/Tadbir'
import type { Locale } from '@/i18n/config'
import { ilovaOdami } from '@/lib/ilova'
import { tadbirOl } from '@/lib/tadbir/baza'
import { tadbirSahifa } from '@/lib/tadbir/korish'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { absolute: 'Tadbir' }, robots: { index: false, follow: false }, referrer: 'no-referrer' }

/** Botdagi tadbir tugmasi shu yerni ochadi. Kabineti bor odam kabinetidagi sahifaga o‘tadi, a’zo bo‘lmagan odam shu yerda yoziladi */
export default async function TadbirSahifasi(props: { params: Promise<{ locale: Locale; id: string }> }) {
  const { locale, id } = await props.params
  const { bot, chat, m } = await ilovaOdami()
  if (!chat) return <div className="il"><Eshik bot={bot} /></div>
  if (m) redirect(`/${locale}/kabinet/tadbirlar/t${Number(id) || 0}`)
  const t = await tadbirSahifa(await tadbirOl(Number(id)), chat)
  return (
    <div className="il">
      {t ? <Tadbir t={t} /> : <p>Bu tadbir topilmadi yoki u boshqa yoshlar uchun.</p>}
      {t && t.holat !== 'taklif' && <Link className="il-tug" href={`/${locale}/ilova`}>Ittifoqqa a’zo bo‘lish</Link>}
    </div>
  )
}
