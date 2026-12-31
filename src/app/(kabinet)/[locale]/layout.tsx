import type { Metadata, Viewport } from 'next'
import { Golos_Text } from 'next/font/google'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'

import { Alifbo } from '@/components/site/Alifbo'
import { EskiOyna } from '@/components/site/EskiOyna'
import { ShaklOgohi } from '@/components/site/ShaklOgohi'
import { TgFayl } from '@/components/telegram/TgFayl'
import { TgIlova } from '@/components/telegram/TgIlova'
import { isLocale } from '@/i18n/config'
import { ALIFBO_GATE, TG_GATE } from '@/lib/inline-scripts'

import '@/app/(frontend)/styles.css'
import '@/app/(frontend)/buttons.css'
import '@/app/(frontend)/azolik.css'
import '@/app/(frontend)/guvohnoma.css'
import '@/components/telegram/telegram.css'
import '@/app/(yetakchi)/yetakchi.css'
import '../kabinet.css'

const shrift = Golos_Text({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--f-golos', display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'),
  icons: { icon: '/favicon.ico', apple: '/apple-touch-icon.png' },
}
export const viewport: Viewport = { themeColor: '#1e3f9f' }

/** Shaxsiy kabinet va botdagi ilova saytdan alohida ko‘rinishda: sayt menyusi, pastki qismi va bezaklari yuklanmaydi */
export default async function KabinetRoot(props: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  return (
    <html lang={locale} className={shrift.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TG_GATE }} />
        {locale === 'uz' && <script dangerouslySetInnerHTML={{ __html: ALIFBO_GATE }} />}
      </head>
      <body className="yk">
        {props.children}
        <TgFayl />
        <TgIlova />
        <EskiOyna />
        {locale === 'uz' && <Alifbo />}
        <ShaklOgohi />
      </body>
    </html>
  )
}
