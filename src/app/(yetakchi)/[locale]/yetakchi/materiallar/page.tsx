import type { Metadata } from 'next'
import Link from 'next/link'

import { YangiMaterial } from '@/components/yetakchi/Material'
import { Bosh, vaqt } from '@/components/yetakchi/Qism'
import { materialYoqilgan, OCHIQ } from '@/lib/material/yoqilgan'
import { sessiyaEgasi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { korishlar } from '@/lib/material/korish'
import { HAFTALIK, haftadagi, idOl } from '@/lib/material/oqim'
import { type Holat, HOLATLAR, turi } from '@/lib/material/tur'
import { son } from '@/lib/tgchat/xodim-matn'
import { db } from '@/lib/tgchat/yozish'

export const metadata: Metadata = { title: 'Materiallar' }

const GURUH: { k: string; t: string; h: Holat[] }[] = [
  { k: '', t: 'Hammasi', h: Object.keys(HOLATLAR) as Holat[] },
  { k: 'ish', t: 'Qoralama va qaytarilgan', h: ['qoralama', 'qaytarildi'] },
  { k: 'kutmoqda', t: 'Tekshiruvda', h: ['navbatda', 'korilmoqda', 'rejada'] },
  { k: 'elon', t: 'E’lon qilingan', h: ['elon'] },
  { k: 'boshqa', t: 'Rad etilgan va olingan', h: ['rad', 'olindi'] },
]

export default async function Materiallar(props: { params: Promise<{ locale: string }>; searchParams: Promise<{ holat?: string }> }) {
  const [{ locale }, { holat }, y] = await Promise.all([props.params, props.searchParams, sessiyaEgasi()])
  if (!y) return null
  if (!(await materialYoqilgan())) return <><Bosh t="Materiallar" /><p className="yk-k">{OCHIQ}</p></>
  const A = `/${locale}/yetakchi`
  const [r, hafta] = await Promise.all([(await db()).find({ collection: 'org-materials', where: { place: { equals: y.place } }, sort: '-updatedAt', limit: 500, depth: 0, pagination: false, overrideAccess: true }), haftadagi(y.place)])
  const g = GURUH.find((x) => x.k === holat) ?? GURUH[0]
  const l = r.docs.filter((m) => g.h.includes(m.status)).sort((a, b) => Number(b.status === 'qaytarildi') - Number(a.status === 'qaytarildi'))
  const kalit = (m: (typeof l)[number]) => (idOl(m.news) ? `news:${idOl(m.news)}` : idOl(m.album) ? `albums:${idOl(m.album)}` : idOl(m.videoDoc) ? `videos:${idOl(m.videoDoc)}` : '')
  const k = await korishlar(r.docs.map(kalit).filter(Boolean))
  const jami = [...k.values()].reduce((a, b) => a + b, 0)
  return (
    <>
      <Bosh t="Materiallar" izoh={`Bu hafta yuborildi: ${hafta} / ${HAFTALIK}. E’lonlar cheklanmaydi`} />
      <ul className="yk-son is-3">
        {([['e’lon qilingan', r.docs.filter((m) => m.status === 'elon').length], ['tekshiruvda', r.docs.filter((m) => GURUH[2].h.includes(m.status)).length], ['ko‘rish', son(jami)]] as const).map(([t, n]) => <li key={t}><div><b>{n}</b><span>{t}</span></div></li>)}
      </ul>
      <section className="yk-k"><h2>Yangi material</h2><YangiMaterial asos={A} /></section>
      <nav className="yk-chip" aria-label="Holati">
        {GURUH.map((x) => <Link key={x.k} href={`${A}/materiallar${x.k ? `?holat=${x.k}` : ''}`} aria-current={x === g ? 'page' : undefined}>{x.t} {r.docs.filter((m) => x.h.includes(m.status)).length}</Link>)}
      </nav>
      {l.length ? (
        <ul className="mt-ro">
          {l.map((m) => {
            const p = idOl(m.photos?.[0]?.photo)
            return (
              <li key={m.id}>
                <Link className="yk-k" href={`${A}/materiallar/${m.id}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <span className="mt-ro-r">{p && <img src={`/api/material/rasm/${p}`} alt="" loading="lazy" />}</span>
                  <span className="mt-ro-m">
                    <b>{m.title || 'Sarlavhasiz qoralama'}</b>
                    <small>{turi(m.kind).t}, {vaqt(m.publishedAt ?? m.sentAt ?? m.updatedAt)}{m.authorName ? `. Muallif: ${m.authorName}` : ''}</small>
                  </span>
                  <span className="mt-ro-h">
                    <span className={`yk-n ${HOLATLAR[m.status][1]}`}>{m.ready && m.status === 'qoralama' ? 'Yetakchi ko‘rigida' : HOLATLAR[m.status][0]}</span>
                    {m.status === 'elon' && <small>{son(k.get(kalit(m)) ?? 0)} ko‘rish{m.quality ? `, sifati ${m.quality}` : ''}</small>}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="yk-k">Bu yerda hozircha material yo‘q.</p>
      )}
    </>
  )
}
