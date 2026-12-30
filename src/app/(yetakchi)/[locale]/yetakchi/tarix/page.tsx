import type { Metadata } from 'next'
import Link from 'next/link'

import { Bosh, soat, vaqt } from '@/components/yetakchi/Qism'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { isTarixTuri, TARIX, tarix, type TarixQator, type TarixTuri } from '@/lib/yetakchi/tarix'

export const metadata: Metadata = { title: 'O‘zgarishlar tarixi' }
const HOLAT: Partial<Record<TarixQator['holat'], [string, string]>> = { kutmoqda: ['Kengash ko‘rmoqda', 'sariq'], qabul: ['Kengash tasdiqlagan', 'yashil'], rad: ['Kengash rad etgan', 'qizil'] }
const qachon = (s: string) => {
  const v = vaqt(s)
  return /^\d{2}:\d{2}$/.test(v) ? `Bugun, ${v}` : `${v}, ${soat(s)}`
}

/** Yetakchi nimani, kimda va qachon o‘zgartirgani: eski va yangi qiymati bilan */
export default async function Tarix(props: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ locale }, s, y] = await Promise.all([props.params, props.searchParams, sessiyaYetakchisi()])
  if (!y) return null
  const tur: TarixTuri = isTarixTuri(s.tur) ? s.tur : 'hammasi'
  const r = await tarix(y, tur, Number(s.bet) || 1)
  const yol = (t: TarixTuri, bet = 1) => {
    const q = new URLSearchParams({ ...(t !== 'hammasi' && { tur: t }), ...(bet > 1 && { bet: String(bet) }) }).toString()
    return `/${locale}/yetakchi/tarix${q ? `?${q}` : ''}`
  }
  return (
    <>
      <Bosh t="O‘zgarishlar tarixi" izoh="O‘zgarish haqida egasiga Telegram bot orqali xabar boradi, uning javobi “Xabarlar” bo‘limiga keladi" />
      <nav className="yk-qismlar" aria-label="O‘zgarish turlari">
        {(Object.keys(TARIX) as TarixTuri[]).map((t) => <Link key={t} href={yol(t)} aria-current={t === tur ? 'page' : undefined}>{TARIX[t]}</Link>)}
      </nav>
      <section className="yk-k">
        {r.l.length ? (
          <ul className="yk-l yk-tarix">
            {r.l.map((x) => (
              <li key={x.kalit}>
                <div>
                  <b>{x.ism}</b>
                  <span>{x.nima}. {qachon(x.vaqt)}{x.kim && x.kim !== y.name ? `. O‘zgartirgan: ${x.kim}` : ''}</span>
                  {x.farq.length > 0 && (
                    <dl>
                      {x.farq.map((f, i) => (
                        <div key={i}><dt>{f.t}</dt><dd>{f.eski && <><s>{f.eski}</s> → </>}{f.yangi || 'olib tashlandi'}</dd></div>
                      ))}
                    </dl>
                  )}
                </div>
                {HOLAT[x.holat] && <span className={`yk-n ${HOLAT[x.holat]![1]}`}>{HOLAT[x.holat]![0]}</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p>Hali o‘zgarish kiritilmagan.</p>
        )}
        {r.betlar > 1 && (
          <nav className="yk-bet" aria-label="Sahifalar">
            {r.bet > 1 && <Link href={yol(tur, r.bet - 1)}>Oldingi</Link>}
            <span>{r.bet} / {r.betlar}</span>
            {r.bet < r.betlar && <Link href={yol(tur, r.bet + 1)}>Keyingi</Link>}
          </nav>
        )}
      </section>
    </>
  )
}
