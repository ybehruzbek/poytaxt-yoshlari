import type { Metadata } from 'next'
import Link from 'next/link'

import { Jadval, Tarkib, vergul } from '@/components/material/Reyting'
import { Etiroz } from '@/components/yetakchi/Etiroz'
import { Bosh } from '@/components/yetakchi/Qism'
import { materialYoqilgan, OCHIQ } from '@/lib/material/yoqilgan'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { blok, etirozim, etirozOxiri, reyting } from '@/lib/material/holat'
import { DAVRLAR, davrKaliti, davrOl, ENG_KAM, isDavr, keyingi, oldingi, yoqotish } from '@/lib/material/reyting'
import { son } from '@/lib/tgchat/xodim-matn'

export const metadata: Metadata = { title: 'Reyting' }
const sana = (s: string | number | Date) => new Date(s).toLocaleDateString('ru-RU', { timeZone: 'Asia/Tashkent' })
const HOLAT = { yangi: 'Ko‘rib chiqilmoqda', qabul: 'Qabul qilindi', rad: 'Rad etildi' } as const

/** Tashkilotning o‘z natijasi: ball nimadan yig‘ilgani, nimani yaxshilash kerakligi va guruhdagi o‘rni */
export default async function Reyting(props: { params: Promise<{ locale: string }>; searchParams: Promise<{ davr?: string; k?: string }> }) {
  const [{ locale }, s, y] = await Promise.all([props.params, props.searchParams, sessiyaYetakchisi()])
  if (!y) return null
  if (!(await materialYoqilgan())) return <><Bosh t="Materiallar" /><p className="yk-k">{OCHIQ}</p></>
  const A = `/${locale}/yetakchi`
  const hozir = new Date().getTime()
  const d = (s.k && davrKaliti(s.k)) || davrOl(isDavr(s.davr) ? s.davr : 'oy', hozir)
  const [{ l, yakun }, avval, e, b] = await Promise.all([reyting(d), reyting(oldingi(d)), etirozim(d.kalit, y.place), blok(y.place)])
  const men = l.find((n) => n.place === y.place)
  const eski = avval.l.find((n) => n.place === y.place)?.ball ?? null
  const guruh = l.filter((n) => n.guruh === men?.guruh && n.ball !== null)
  const farq = men?.ball != null && eski !== null ? Math.round((men.ball - eski) * 10) / 10 : null
  const oxiri = yakun ? etirozOxiri(yakun) : null
  return (
    <>
      <Bosh t="Reyting" izoh={yakun ? `Yakuniy natija, ${sana(yakun.closedAt)}` : d.tur === 'hafta' ? 'Haftalik natija dastlabki, rasmiy o‘rin emas' : d.oxir > hozir ? 'Davr davom etmoqda, natija har kuni yangilanadi' : 'Davr tugagan, natija hali yakunlanmagan'} />
      {b && <p className="yk-xato"><b>Material yuborish {sana(b.until)} gacha to‘xtatilgan.</b> Sababi: {b.reason}</p>}
      <nav className="yk-chip" aria-label="Davr">
        {DAVRLAR.map((x) => <Link key={x.v} href={`${A}/reyting?davr=${x.v}`} aria-current={d.tur === x.v ? 'page' : undefined}>{x.t}</Link>)}
      </nav>
      <div className="ry-dv">
        <Link className="yk-t is-oq is-kich" href={`${A}/reyting?k=${oldingi(d).kalit}`} aria-label="Oldingi davr">←</Link>
        <b>{d.nom}</b>
        {d.oxir <= hozir && <Link className="yk-t is-oq is-kich" href={`${A}/reyting?k=${keyingi(d).kalit}`} aria-label="Keyingi davr">→</Link>}
      </div>
      <ul className="yk-son is-3">
        {([['yuborilgan', men?.yuborilgan ?? 0], ['e’lon qilingan', men?.elon ?? 0], ['ko‘rish', son(men?.korish ?? 0)]] as const).map(([t, n]) => <li key={t}><div><b>{n}</b><span>{t}</span></div></li>)}
      </ul>
      {men?.qism ? (
        <div className="ry-2">
          <section className="yk-k">
            <h2>Ball tarkibi</h2>
            <p className="ry-kat">{vergul(men.ball!)} ball</p>
            <p>{men.orin}-o‘rin, {guruh.length} ta tashkilot ichida ({men.guruh}).{farq !== null && farq !== 0 ? ` O‘tgan davrga nisbatan ${farq > 0 ? '+' : '−'}${vergul(Math.abs(farq))} ball.` : ''}</p>
            <Tarkib q={men.qism} />
          </section>
          <section className="yk-k">
            <h2>Nimani yaxshilash kerak</h2>
            <ol className="ry-ms">{yoqotish(men.qism).filter((x) => x.yoqoldi >= 0.5).slice(0, 3).map((x) => <li key={x.k}><b>{x.t}: yana {vergul(x.yoqoldi)} ballgacha</b><span>{x.maslahat}</span></li>)}</ol>
            <p>Qayta ishlashga yuborilgan material ballni kamaytirmaydi. Bu davrda: {men.qaytarilgan} ta.</p>
          </section>
        </div>
      ) : (
        <section className="yk-k">
          <h2>Ball hali hisoblanmagan</h2>
          <p>O‘rin olish uchun bu davrda kamida {ENG_KAM[d.tur]} ta material bo‘yicha yakuniy qaror chiqishi kerak. Hozir: {(men?.elon ?? 0) + (men?.rad ?? 0)} ta, tekshiruvda: {men?.kutmoqda ?? 0} ta.</p>
          <Link className="yk-t is-kich" href={`${A}/materiallar`}>Material tayyorlash</Link>
        </section>
      )}
      {(e || yakun) && (
        <section className="yk-k">
          <h2>E’tiroz</h2>
          {e ? (
            <>
              <p><b>{HOLAT[e.status]}.</b> {e.status === 'yangi' && e.dueAt ? `Javob muddati: ${sana(e.dueAt)}` : ''}</p>
              <p className="ry-mt">{e.text}</p>
              {e.answer && <p className="ry-mt"><b>Javob:</b> {e.answer}</p>}
            </>
          ) : oxiri && oxiri.getTime() > hozir ? (
            <Etiroz davr={d.kalit} oxiri={sana(oxiri)} />
          ) : (
            <p>E’tiroz bildirish muddati tugagan ({oxiri && sana(oxiri)}).</p>
          )}
        </section>
      )}
      {guruh.length > 0 && <section className="yk-k"><h2>{men?.guruh}</h2><Jadval l={guruh} men={y.place} /></section>}
    </>
  )
}
