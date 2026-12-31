import Link from 'next/link'
import { redirect } from 'next/navigation'

import { BlokForma, Chop, EtirozJavobi, QaytaBaho, Tanlov, Yakunlash } from '@/components/boshqaruv/ReytingPanel'
import { Top } from '@/components/boshqaruv/Shell'
import { Jadval, Tarkib, vergul } from '@/components/material/Reyting'
import { getPayloadClient, requireUser } from '@/lib/boshqaruv/auth'
import { talabalarSoni } from '@/lib/boshqaruv/tashkilot'
import { bloklar, reyting, tezlik } from '@/lib/material/holat'
import { elonHuquqi, idOl } from '@/lib/material/oqim'
import { DAVRLAR, davrKaliti, davrOl, ENG_KAM, GURUHLAR, GURUHSIZ, isDavr, keyingi, KORSATKICH, oldingi, tanla } from '@/lib/material/reyting'
import { son } from '@/lib/tgchat/xodim-matn'

export const metadata = { title: 'Reyting va monitoring' }
const sana = (s: string | number) => new Date(s).toLocaleDateString('ru-RU', { timeZone: 'Asia/Tashkent' })

const TARTIB: string[] = [...GURUHLAR.map((g) => g.t), GURUHSIZ]

/** Tashkilotlar monitoringi: reyting, taqqoslash, bloklash, qayta baholash va e’tirozlar */
export default async function Reyting({ searchParams }: { searchParams: Promise<{ davr?: string; k?: string; t?: string | string[] }> }) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'muharrir') redirect('/boshqaruv')
  const s = await searchParams
  const hozir = new Date().getTime()
  const d = (s.k && davrKaliti(s.k)) || davrOl(isDavr(s.davr) ? s.davr : 'oy', hozir)
  const payload = await getPayloadClient()
  const o = { overrideAccess: true, pagination: false } as const
  const [talaba, { l, yakun }, tz, bl, etirozlar, baholangan] = await Promise.all([
    talabalarSoni(),
    reyting(d),
    tezlik(d.bosh, d.oxir),
    bloklar(),
    payload.find({ collection: 'org-appeals', where: { status: { equals: 'yangi' } }, sort: 'dueAt', limit: 50, depth: 0, ...o }).then((r) => r.docs),
    payload.find({ collection: 'org-materials', where: { and: [{ firstSentAt: { greater_than_equal: new Date(d.bosh).toISOString() } }, { firstSentAt: { less_than: new Date(d.oxir).toISOString() } }, { quality: { exists: true } }] }, limit: 20_000, depth: 0, select: { title: true, place: true, quality: true, quality2: true, quality2By: true, scoredBy: true }, ...o }).then((r) => r.docs),
  ])
  const huquq = elonHuquqi(user)
  const tanlangan = (Array.isArray(s.t) ? s.t : s.t ? [s.t] : []).filter((x) => l.some((n) => n.place === x)).slice(0, 4)
  const href = `/boshqaruv/reyting?k=${d.kalit}`
  const t = tanlangan.map((x) => l.find((n) => n.place === x)!)
  const jami = (k: 'yuborilgan' | 'elon' | 'qaytarilgan' | 'rad' | 'korish') => l.reduce((a, n) => a + n[k], 0)
  const guruhlar = [...new Set(l.map((n) => n.guruh))].sort((a, b) => TARTIB.indexOf(a) - TARTIB.indexOf(b))
  const faol = l.filter((n) => n.yuborilgan > 0)
  const qayta = tanla(baholangan).filter((m) => m.quality2 == null)
  const farqli = baholangan.filter((m) => m.quality2 != null && Math.abs(m.quality2 - (m.quality ?? 0)) > 20)
  const qator: [string, (n: (typeof t)[number]) => string][] = [
    ['O‘rni (guruhi)', (n) => `${n.orin ?? '–'} (${n.guruh})`],
    ['Talabalar soni', (n) => (talaba.has(n.place) ? son(talaba.get(n.place)!) : 'Kiritilmagan')],
    ['Umumiy ball', (n) => (n.ball === null ? 'Ma’lumot yetarli emas' : vergul(n.ball))],
    ...KORSATKICH.map((k): [string, (n: (typeof t)[number]) => string] => [`${k.t}, ${k.vazn} balldan`, (n) => (n.qism ? vergul(Math.round(n.qism[k.k] * k.vazn * 10) / 10) : '–')]),
    ['Yuborilgan', (n) => String(n.yuborilgan)],
    ['E’lon qilingan', (n) => String(n.elon)],
    ['Qaytarilgan', (n) => String(n.qaytarilgan)],
    ['Rad etilgan', (n) => String(n.rad)],
    ['Ko‘rishlar', (n) => son(n.korish)],
    ['Oxirgi material', (n) => (n.oxirgi ? sana(n.oxirgi) : 'Yo‘q')],
  ]
  return (
    <>
      <Top keng title="Reyting va monitoring" crumbs={[{ t: 'Sayt' }, { t: 'Reyting va monitoring' }]}>
        <Chop />
        <a className="btn btn-primary" href={`/api/reyting?k=${d.kalit}`} download>Excel’ga yuklash</a>
      </Top>
      <div className="content yks ry">
        <nav className="yks__n ry-n" aria-label="Davr">
          {DAVRLAR.map((x) => <Link key={x.v} className={`btn btn-sm ${d.tur === x.v ? 'btn-primary' : 'btn-ghost'}`} aria-current={d.tur === x.v ? 'page' : undefined} href={`/boshqaruv/reyting?davr=${x.v}`}>{x.t}</Link>)}
          <Link className="btn btn-sm btn-ghost" href={`/boshqaruv/reyting?k=${oldingi(d).kalit}`} aria-label="Oldingi davr">←</Link>
          <b>{d.nom}</b>
          {d.oxir <= hozir && <Link className="btn btn-sm btn-ghost" href={`/boshqaruv/reyting?k=${keyingi(d).kalit}`} aria-label="Keyingi davr">→</Link>}
        </nav>
        <p>{yakun ? `Yakunlangan: ${sana(yakun.closedAt)}, ${yakun.by}. Natija muhrlangan.` : d.oxir > hozir ? 'Davr davom etmoqda, natija har kuni o‘zgaradi.' : d.tur === 'hafta' ? 'Haftalik natija dastlabki, rasmiy o‘rin emas.' : 'Davr tugagan, hali yakunlanmagan.'} O‘rin uchun kamida {ENG_KAM[d.tur]} ta yakuniy qaror olgan material kerak.</p>
        {!yakun && d.tur !== 'hafta' && d.oxir <= hozir && huquq && <Yakunlash kalit={d.kalit} nom={d.nom} />}
        <ul className="ry-son">
          {([['faol tashkilot', `${faol.length} / ${l.length}`], ['yuborilgan', son(jami('yuborilgan'))], ['e’lon qilingan', son(jami('elon'))], ['qaytarilgan', son(jami('qaytarilgan'))], ['rad etilgan', son(jami('rad'))], ['ko‘rish', son(jami('korish'))], ['o‘rtacha javob vaqti', tz.soat === null ? '–' : `${vergul(tz.soat)} soat`], ['muddati o‘tgan javob', `${tz.kech} / ${tz.javob}`]] as const).map(([n, v]) => <li key={n} className="card"><b>{v}</b><span>{n}</span></li>)}
        </ul>
        {etirozlar.length > 0 && (
          <section className="card yks__k ry-yoq">
            <h2>E’tirozlar</h2>
            {etirozlar.map((e) => (
              <article key={e.id} className="ry-e">
                <h3>{e.place}</h3>
                <p>{davrKaliti(e.period)?.nom}. Bergan: {e.by}. Javob muddati: {e.dueAt ? sana(e.dueAt) : ''}</p>
                <p className="yks__m">{e.text}</p>
                <p><Link href={`/boshqaruv/materiallar?holat=elon&tashkilot=${encodeURIComponent(e.place)}`}>Tashkilot materiallarini ochish</Link></p>
                {huquq ? <EtirozJavobi id={e.id} /> : <small>Javobni matbuot xizmati rahbari beradi.</small>}
              </article>
            ))}
          </section>
        )}
        <section className="card yks__k">
          <h2>{t.length > 1 ? 'Taqqoslash' : t.length ? t[0].place : 'Tashkilotni ochish yoki taqqoslash'}</h2>
          <div className="ry-yoq"><Tanlov hammasi={l.map((n) => n.place).sort((a, b) => a.localeCompare(b, 'uz'))} tanlangan={tanlangan} href={href} /></div>
          {t.length === 1 && (
            <div className="ry-2">
              <div>{t[0].qism ? <><p className="ry-kat">{vergul(t[0].ball!)} ball, {t[0].orin}-o‘rin ({t[0].guruh})</p><Tarkib q={t[0].qism} /></> : <p>Bu davrda ball berish uchun ma’lumot yetarli emas: yuborilgan {t[0].yuborilgan}, e’lon qilingan {t[0].elon}.</p>}</div>
              <div className="ry-yoq mtp__f">
                <Link className="btn btn-sm btn-ghost" href={`/boshqaruv/materiallar?holat=elon&tashkilot=${encodeURIComponent(t[0].place)}`}>Materiallari</Link>
                {huquq && <BlokForma key={t[0].place} place={t[0].place} blok={bl.has(t[0].place) ? { sabab: bl.get(t[0].place)!.reason, sana: sana(bl.get(t[0].place)!.until), by: bl.get(t[0].place)!.by } : null} />}
              </div>
            </div>
          )}
          {t.length > 1 && (
            <div className="ry-o"><table className="ry-j ry-taq"><thead><tr><th>Ko‘rsatkich</th>{t.map((n) => <th key={n.place}>{n.place}</th>)}</tr></thead><tbody>{qator.map(([nom, f]) => <tr key={nom}><td>{nom}</td>{t.map((n) => <td key={n.place}>{f(n)}</td>)}</tr>)}</tbody></table></div>
          )}
        </section>
        {guruhlar.map((g) => {
          const x = l.filter((n) => n.guruh === g)
          const korinadi = x.filter((n) => n.yuborilgan > 0)
          return (
            <section key={g} className="card yks__k">
              <h2>{g}: {x.length} ta</h2>
              {g === GURUHSIZ && <p className="mtp__og">Bu OTTlarning talabalar soni kiritilmagan, shuning uchun hammasi bitta guruhda solishtirilmoqda. Sonini <Link href="/boshqaruv/bolim/otts">OTTlar bo‘limida</Link> kiriting.</p>}
              {korinadi.length > 0 && <Jadval l={korinadi} belgi={(n) => <><Link href={`${href}&t=${encodeURIComponent(n.place)}`}><b>{n.place}</b></Link>{talaba.has(n.place) && <small> {son(talaba.get(n.place)!)} talaba</small>}{bl.has(n.place) && <small className="mtp__kech"> Bloklangan, {sana(bl.get(n.place)!.until)} gacha</small>}</>} />}
              {x.length > korinadi.length && <details><summary>Material yubormagan: {x.length - korinadi.length} ta</summary><ul className="ry-yo">{x.filter((n) => !n.yuborilgan).map((n) => <li key={n.place}><Link href={`${href}&t=${encodeURIComponent(n.place)}`}>{n.place}</Link>{talaba.has(n.place) && <small> {son(talaba.get(n.place)!)} talaba</small>}</li>)}</ul></details>}
            </section>
          )
        })}
        <section className="card yks__k ry-yoq">
          <h2>Baholar xolisligini tekshirish</h2>
          <p>Tizim baholangan materiallarning 10 foizini o‘zi tanlaydi. Ularni boshqa xodim qayta baholaydi, farq 20 balldan oshsa, birgalikda ko‘riladi.</p>
          {qayta.map((m) => (
            <article key={m.id} className="ry-e">
              <h3><Link href={`/boshqaruv/materiallar/${m.id}`} target="_blank">{m.title}</Link></h3>
              <p>{m.place}. Birinchi baho qayta baholangandan keyin ko‘rinadi.</p>
              {idOl(m.scoredBy) === user.id ? <small>Birinchi bahoni o‘zingiz qo‘ygansiz, buni boshqa xodim baholaydi.</small> : <details><summary>Qayta baholash</summary><QaytaBaho id={m.id} /></details>}
            </article>
          ))}
          {!qayta.length && <p>Qayta baholash kutayotgan material yo‘q.</p>}
          {farqli.length > 0 && <div className="mtp__og"><b>Farqi katta baholar:</b><ul>{farqli.map((m) => <li key={m.id}><Link href={`/boshqaruv/materiallar/${m.id}`}>{m.title}</Link>: {m.quality} va {m.quality2} ({m.quality2By})</li>)}</ul></div>}
        </section>
      </div>
    </>
  )
}
