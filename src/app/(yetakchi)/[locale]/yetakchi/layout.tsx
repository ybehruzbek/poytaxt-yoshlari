import type { Metadata } from 'next'
import { Alifbo } from '@/components/site/Alifbo'
import { TilTanlov } from '@/components/site/TilTanlov'
import { ShaklOgohi } from '@/components/site/ShaklOgohi'
import { EskiOyna } from '@/components/site/EskiOyna'
import { Golos_Text } from 'next/font/google'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'

import { YetakchiKirish } from '@/components/guvohnoma/YetakchiKirish'
import { TgFayl } from '@/components/telegram/TgFayl'
import { TgKirish } from '@/components/telegram/TgKirish'
import { Ust, Yon } from '@/components/yetakchi/Yon'
import { isLocale } from '@/i18n/config'
import { amaldagi } from '@/lib/guvohnoma/rahbar'
import { materialYoqilgan } from '@/lib/material/yoqilgan'
import { sessiyaEgasi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { ALIFBO_GATE, TG_GATE } from '@/lib/inline-scripts'
import { sonlar } from '@/lib/yetakchi/suhbat'

import '@/app/(frontend)/styles.css'
import '@/app/(frontend)/buttons.css'
import '@/app/(frontend)/azolik.css'
import '@/components/telegram/telegram.css'
import '@/components/material/material.css'
import '../../yetakchi.css'

const shrift = Golos_Text({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--f-golos', display: 'swap' })

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { template: '%s — Yoshlar yetakchisi kabineti', default: 'Yoshlar yetakchisi kabineti' }, robots: { index: false, follow: false }, referrer: 'no-referrer', icons: { icon: '/favicon.ico' } }

/** Yetakchi kabineti saytdan alohida ko‘rinishda: chapda menyu, o‘ngda bo‘lim. Kirilmagan bo‘lsa, istalgan manzilda kirish oynasi chiqadi */
export default async function YetakchiLayout(props: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const y = await sessiyaEgasi()
  const asos = `/${locale}/yetakchi`
  return (
    <html lang={locale} className={shrift.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TG_GATE }} />
        {locale === 'uz' && <script dangerouslySetInnerHTML={{ __html: ALIFBO_GATE }} />}
      </head>
      <body className="yk">
        {y ? (
          <div className="yk-gr">
            <Yon asos={asos} n={await sonlar(y)} muallif={!amaldagi(y)} material={await materialYoqilgan()} />
            <main className="yk-oq">
              <Ust asos={asos} ism={`${y.lastName} ${y.firstName}`} ott={y.place} surat={y.photo ? `/api/yetakchi/koordinator/${y.id}` : ''} muallif={!amaldagi(y)} />
              <div className="yk-m">
                <TgKirish tur="yetakchi" ochiq />
                {props.children}
              </div>
            </main>
            <TgFayl />
          </div>
        ) : (
          <main className="kir">
            <div className="kir__k">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <a href={`/${locale}`}><img className="kbn-logo" src="/img/logo-uz.webp" width={322} height={180} alt="O‘zbekiston yoshlar ittifoqi Toshkent shahar hududiy Kengashi" /></a>
              <TilTanlov />
              <h1>Yoshlar yetakchisi kabineti</h1>
              <TgKirish tur="yetakchi" />
              <YetakchiKirish />
            </div>
          </main>
        )}
        <EskiOyna />
        {locale === 'uz' && <Alifbo />}
        <ShaklOgohi />
      </body>
    </html>
  )
}
