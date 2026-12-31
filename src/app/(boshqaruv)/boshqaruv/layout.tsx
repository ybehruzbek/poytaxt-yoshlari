import type { Metadata, Viewport } from 'next'
import { Golos_Text } from 'next/font/google'

import { Alifbo } from '@/components/site/Alifbo'
import { ShaklOgohi } from '@/components/site/ShaklOgohi'
import { ALIFBO_GATE, TG_GATE } from '@/lib/inline-scripts'

import './boshqaruv.css'
import '@/components/material/material.css'

const shrift = Golos_Text({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--f-golos', display: 'swap' })

export const metadata: Metadata = {
  title: { default: 'Boshqaruv paneli', template: '%s — Boshqaruv paneli' },
  robots: { index: false, follow: false },
  icons: { icon: '/favicon.ico' },
}

export const viewport: Viewport = { themeColor: '#1e3f9f' }

/** Yangi boşqaruv paneli: saytdan alohida ildiz layout (sayt uslublari va skriptlari yuklanmaydi) */
export default function BoshqaruvRoot({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz" className={shrift.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TG_GATE }} />
        <script dangerouslySetInnerHTML={{ __html: ALIFBO_GATE }} />
      </head>
      <body>
        {children}
        <Alifbo />
        <ShaklOgohi />
      </body>
    </html>
  )
}
