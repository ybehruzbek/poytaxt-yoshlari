import Link from 'next/link'
import { redirect } from 'next/navigation'

import { Top } from '@/components/boshqaruv/Shell'
import { Tabriknoma } from '@/components/boshqaruv/Tabriknoma'
import { requireUser } from '@/lib/boshqaruv/auth'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { BAYRAMLAR, bayramTop, joriyBayram, ochiqmi } from '@/lib/tabrik/bayramlar'
import { tabrikHolati } from '@/lib/tabrik/yubor'
import { botYoqilgan } from '@/lib/tgchat/api'

export const metadata = { title: 'Tabriknomalar' }

/** Bayram tabriknomalarini bot orqali yuborish: avval o‘ziga sinov, keyin har bir guruh alohida tasdiqlanadi. Faqat administrator. */
export default async function TabriknomaRoute({ searchParams }: { searchParams: Promise<{ bayram?: string }> }) {
  const user = await requireUser()
  if (user.role !== 'admin') redirect('/boshqaruv')
  const bugun = bugunSana()
  const b = bayramTop((await searchParams).bayram) ?? joriyBayram(bugun)
  return (
    <>
      <Top title={b.t} crumbs={[{ t: 'Odamlar va tashkilotlar' }, { t: 'Tabriknomalar' }]} />
      <div className="content">
        {BAYRAMLAR.length > 1 && (
          <nav className="xg__amal" aria-label="Bayramlar">
            {BAYRAMLAR.map((x) => (
              <Link key={x.v} href={`/boshqaruv/tabriknoma?bayram=${x.v}`} className={`btn btn-sm ${x.v === b.v ? 'btn-primary' : 'btn-ghost'}`} aria-current={x.v === b.v ? 'page' : undefined}>
                {x.t}
              </Link>
            ))}
          </nav>
        )}
        {botYoqilgan() ? (
          <Tabriknoma key={b.v} bayram={b.v} ochiq={ochiqmi(b, bugun)} muddat={`${nuqtali(b.dan)} dan ${nuqtali(b.gacha)} gacha`} holat={await tabrikHolati(b)} telegram={!!user.tgId} />
        ) : (
          <div className="card empty-state">Telegram bot ulanmagan.</div>
        )}
      </div>
    </>
  )
}
