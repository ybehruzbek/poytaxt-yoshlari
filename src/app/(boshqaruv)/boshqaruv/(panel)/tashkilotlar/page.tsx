import Link from 'next/link'
import { redirect } from 'next/navigation'

import { SearchBox } from '@/components/boshqaruv/inbox/SearchBox'
import { Top } from '@/components/boshqaruv/Shell'
import { requireUser } from '@/lib/boshqaruv/auth'
import { tashkilotlar, type TashkilotTuri } from '@/lib/boshqaruv/tashkilot'
import { ishHolati } from '@/lib/boshqaruv/tashkilot-holat'

export const metadata = { title: 'Tashkilotlar' }
const TURLAR: { v: TashkilotTuri; t: string }[] = [
  { v: 'hammasi', t: 'Hammasi' },
  { v: 'yetakchisiz', t: 'Yetakchisi yo‘q' },
  { v: 'ariza', t: 'Arizasi kutmoqda' },
]

/** Oliy ta’lim tashkilotlari bir ro‘yxatda: yetakchisi, a’zolari, kutayotgan ishi. A’zosi ko‘plari birinchi turadi */
export default async function Tashkilotlar({ searchParams }: { searchParams: Promise<{ tur?: string; q?: string }> }) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'operator') redirect('/boshqaruv')
  const sp = await searchParams
  const tur = TURLAR.find((x) => x.v === sp.tur)?.v ?? 'hammasi'
  const q = typeof sp.q === 'string' ? sp.q : ''
  const r = await tashkilotlar({ tur, q })
  return (
    <>
      <Top title="Tashkilotlar" crumbs={[{ t: 'Odamlar va tashkilotlar' }, { t: 'Tashkilotlar' }]} />
      <div className="content">
        {r.sonlar.yetakchisiz > 0 && (
          <p className="note">
            {r.sonlar.yetakchisiz} ta oliy ta’lim tashkilotida guvohnomali yetakchi yo‘q, ularda {r.azoYetakchisiz} nafar a’zo bor.
          </p>
        )}
        <div className="toolbar">
          <nav className="seg" aria-label="Saralash">
            {TURLAR.map((x) => (
              <Link key={x.v} href={`/boshqaruv/tashkilotlar?${new URLSearchParams({ ...(x.v !== 'hammasi' && { tur: x.v }), ...(q && { q }) })}`} className={tur === x.v ? 'is-act' : undefined} aria-current={tur === x.v ? 'true' : undefined}>
                {x.t} <em>{r.sonlar[x.v]}</em>
              </Link>
            ))}
          </nav>
          <div className="filters">
            <SearchBox q={q} placeholder="Tashkilot yoki yetakchi nomi" />
          </div>
        </div>
        {r.l.length === 0 ? (
          <div className="card empty-state">
            <b>Hech narsa topilmadi</b>
          </div>
        ) : (
          <ul className="card tsh">
            {r.l.map((x) => (
              <li key={x.ott}>
                <Link href={`/boshqaruv/tashkilotlar/karta?ott=${encodeURIComponent(x.ott)}`} prefetch={false}>
                  <span className="tsh__n">
                    <b>{x.ott}</b>
                    <small>{x.yetakchi || [ishHolati(x.holat), x.masul && `mas’ul: ${x.masul}`].filter(Boolean).join(', ')}</small>
                  </span>
                  <span className="tsh__b">
                    {!x.yetakchi && <span className="pill no-dot t-orange">{x.yetakchiArizasi ? 'Yetakchi arizasi bor' : 'Yetakchisi yo‘q'}</span>}
                    {x.ariza > 0 && <span className="pill no-dot t-yellow">Ariza: {x.ariza}</span>}
                    {x.kech > 0 ? <span className="pill no-dot t-pink">Muddati o‘tgan murojaat: {x.kech}</span> : x.murojaat > 0 && <span className="pill no-dot t-blue">Murojaat: {x.murojaat}</span>}
                  </span>
                  <span className="tsh__s">
                    <b>{x.azo}</b> a’zo
                  </span>
                  <span className="tsh__s">
                    <b>{x.koord}</b> koordinator
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}
