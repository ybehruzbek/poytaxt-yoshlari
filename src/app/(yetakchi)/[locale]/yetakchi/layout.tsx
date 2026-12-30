import type { Metadata } from 'next'
import { Alifbo } from '@/components/site/Alifbo'
import { ShaklOgohi } from '@/components/site/ShaklOgohi'
import { EskiOyna } from '@/components/site/EskiOyna'
import { Inter, Montserrat } from 'next/font/google'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'

import { YetakchiKirish } from '@/components/guvohnoma/YetakchiKirish'
import { TgFayl } from '@/components/telegram/TgFayl'
import { TgKirish } from '@/components/telegram/TgKirish'
import { Yon } from '@/components/yetakchi/Yon'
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

const head = Montserrat({ subsets: ['latin'], weight: ['600', '700', '800'], variable: '--f-head', display: 'swap' })
const body = Inter({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--f-body', display: 'swap' })

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { template: '%s — Yoshlar yetakchisi kabineti', default: 'Yoshlar yetakchisi kabineti' }, robots: { index: false, follow: false }, referrer: 'no-referrer', icons: { icon: '/favicon.ico' } }

/** Yetakchi kabineti saytdan alohida ko‘rinishda: chapda menyu, o‘ngda bo‘lim. Kirilmagan bo‘lsa, istalgan manzilda kirish oynasi chiqadi */
export default async function YetakchiLayout(props: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const y = await sessiyaEgasi()
  return (
    <html lang={locale} className={`${head.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TG_GATE }} />
        {locale === 'uz' && <script dangerouslySetInnerHTML={{ __html: ALIFBO_GATE }} />}
      </head>
      <body className="yk">
        {y ? (
          <div className="yk-gr">
            <Yon asos={`/${locale}/yetakchi`} ism={`${y.lastName} ${y.firstName}`} ott={y.place} surat={y.photo ? `/api/yetakchi/koordinator/${y.id}` : ''} n={await sonlar(y)} muallif={!amaldagi(y)} material={await materialYoqilgan()} />
            <main className="yk-m">
              <TgKirish tur="yetakchi" ochiq />
              {props.children}
            </main>
            <TgFayl />
          </div>
        ) : (
          <main className="yk-kirish">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <a href={`/${locale}`}><img src="/img/logo-uz.webp" width={150} height={68} alt="O‘zbekiston yoshlar ittifoqi Toshkent shahar hududiy Kengashi" /></a>
            <h1>Yoshlar yetakchisi kabineti</h1>
            <TgKirish tur="yetakchi" />
            <YetakchiKirish />
          </main>
        )}
        <EskiOyna />
        {locale === 'uz' && <Alifbo />}
        <ShaklOgohi />
      </body>
    </html>
  )
}
