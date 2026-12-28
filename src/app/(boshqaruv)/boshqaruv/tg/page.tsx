import type { Metadata } from 'next'

import { TgKirish } from '@/components/boshqaruv/TgKirish'
import { panelYoli } from '@/lib/boshqaruv/panel-yoli'

export const metadata: Metadata = { title: 'Boshqaruv paneli', robots: { index: false, follow: false } }

/** Bot ichida ochiladigan kirish sahifasi (Telegram Mini App) */
export default async function TgPage({ searchParams }: { searchParams: Promise<{ yol?: string }> }) {
  return (
    <main className="login">
      <div className="login__card">
        <img className="login__logo" src="/img/logo-uz.webp" width={322} height={180} alt="O‘zbekiston yoshlar ittifoqi Toshkent shahar hududiy Kengashi" />
        <h1>Boshqaruv paneli</h1>
        <TgKirish yol={panelYoli((await searchParams).yol)} />
      </div>
    </main>
  )
}
