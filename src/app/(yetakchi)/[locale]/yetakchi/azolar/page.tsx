import type { Metadata } from 'next'
import Link from 'next/link'

import { AzoQidiruv } from '@/components/yetakchi/AzoQidiruv'
import { Bosh, Bosqich, Rasm } from '@/components/yetakchi/Qism'
import { DARAJALAR } from '@/lib/guvohnoma/daraja'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { azolar, isQism, QISM, type Qism, TARTIB } from '@/lib/yetakchi/azolar'

export const metadata: Metadata = { title: 'A’zolar' }
type S = Record<string, string | string[] | undefined>
const bitta = (x: string | string[] | undefined) => (typeof x === 'string' ? x : '')

export default async function Azolar(props: { params: Promise<{ locale: string }>; searchParams: Promise<S> }) {
  const [{ locale }, s, y] = await Promise.all([props.params, props.searchParams, sessiyaYetakchisi()])
  if (!y) return null
  const A = `/${locale}/yetakchi`
  const [q, bosqich, tartib] = [bitta(s.q), bitta(s.bosqich), bitta(s.tartib)]
  const qism: Qism = isQism(s.qism) ? s.qism : 'azo'
  const r = await azolar(y.place, { qism, q, bosqich, tartib, bet: Number(bitta(s.bet)) || 1 })
  const bet = (n: number) => `${A}/azolar?${new URLSearchParams({ ...(q && { q }), ...(bosqich && { bosqich }), ...(tartib && { tartib }), ...(qism !== 'azo' && { qism }), bet: String(n) })}`
  const qismHref = (v: Qism) => `${A}/azolar?${new URLSearchParams({ ...(q && { q }), ...(bosqich && { bosqich }), ...(tartib && { tartib }), ...(v !== 'azo' && { qism: v }) })}`.replace(/\?$/, '')
  return (
    <>
      <Bosh t="A’zolar" izoh={`${q || bosqich ? 'Topildi' : 'Tashkilotingizda guvohnomali a’zolar'}: ${r.sonlar.azo + r.sonlar.koordinator + r.sonlar.nomzod}`} />
      <nav className="yk-qismlar" aria-label="A’zolar ro‘yxatlari">
        {(Object.keys(QISM) as Qism[]).map((v) => <Link key={v} href={qismHref(v)} aria-current={v === qism ? 'page' : undefined}>{QISM[v]} <b>{r.sonlar[v]}</b></Link>)}
      </nav>
      <AzoQidiruv>
        {qism !== 'azo' && <input type="hidden" name="qism" value={qism} />}
        <input name="q" type="search" defaultValue={q} maxLength={80} placeholder="Ism yoki guvohnoma raqami" aria-label="A’zoni qidirish" />
        <select name="bosqich" defaultValue={bosqich} aria-label="Bosqich">
          <option value="">Hamma bosqichlar</option>
          {DARAJALAR.map((d) => <option key={d.v} value={d.v}>{d.t}</option>)}
        </select>
        <select name="tartib" defaultValue={tartib} aria-label="Tartib">{Object.entries(TARTIB).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
        <button className="yk-t" type="submit">Qidirish</button>
      </AzoQidiruv>
      <section className="yk-k">
        {r.l.length ? (
          <table className="yk-jadval">
            <thead><tr><th>A’zo</th><th>Guvohnoma</th><th>Bosqichi</th><th>Berilgan sana</th><th><span className="yk-yashirin">Amal</span></th></tr></thead>
            <tbody>
              {r.l.map((a) => (
                <tr key={a.id}>
                  <td><Rasm src={a.surat ? `/api/yetakchi/azo/${a.id}` : ''} ism={a.ism} /><b>{a.ism}</b></td>
                  <td>{a.raqam}</td>
                  <td><Bosqich t={a.bosqich} d={a.daraja} /></td>
                  <td>{a.sana}</td>
                  <td><span className="yk-amallar"><Link className="yk-t is-oq is-kich" href={`${A}/azolar/${a.id}`}>Tahrirlash</Link>{a.yoziladi ? <Link className="yk-t is-oq is-kich" href={`${A}/xabarlar?azo=${a.id}`}>Yozish</Link> : <small>Telegrami ulanmagan</small>}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>{q || bosqich ? 'Bu ro‘yxatda bunday a’zo topilmadi.' : { azo: 'Hali guvohnomali a’zo yo‘q.', koordinator: 'A’zolar orasida hali guvohnomali koordinator yo‘q.', nomzod: 'Ko‘rib chiqilayotgan koordinatorlik arizasi yo‘q.' }[qism]}</p>
        )}
        {r.betlar > 1 && (
          <nav className="yk-bet" aria-label="Sahifalar">
            {r.bet > 1 && <Link href={bet(r.bet - 1)}>Oldingi</Link>}
            <span>{r.bet} / {r.betlar}</span>
            {r.bet < r.betlar && <Link href={bet(r.bet + 1)}>Keyingi</Link>}
          </nav>
        )}
      </section>
      {qism !== 'azo' && <p className="yk-izoh">Arizalar va koordinatorlar tarkibi <Link href={`${A}/koordinatorlar`}>“Koordinatorlar” bo‘limida</Link> boshqariladi.</p>}
      <p className="yk-izoh">Telefon raqamlari ko‘rinmaydi: a’zoga “Yozish” tugmasi orqali murojaat qilinadi.</p>
    </>
  )
}
