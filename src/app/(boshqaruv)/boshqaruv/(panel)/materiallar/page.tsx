import Link from 'next/link'
import { redirect } from 'next/navigation'

import { BolimTugmasi, Vakolatlar } from '@/components/boshqaruv/MaterialPanel'
import { Top } from '@/components/boshqaruv/Shell'
import { Varaqlar } from '@/components/boshqaruv/Varaqlar'
import { getPayloadClient, requireUser } from '@/lib/boshqaruv/auth'
import { elonHuquqi, idOl } from '@/lib/material/oqim'
import { type Holat, HOLATLAR, TURLAR, turi } from '@/lib/material/tur'
import { materialYoqilgan } from '@/lib/material/yoqilgan'
import type { Where } from 'payload'

export const metadata = { title: 'Tashkilot materiallari' }

const GURUH: { k: string; t: string; h: Holat[] }[] = [
  { k: '', t: 'Tekshiruv navbati', h: ['navbatda', 'korilmoqda'] },
  { k: 'qaytarildi', t: 'Qaytarilgan', h: ['qaytarildi'] },
  { k: 'rejada', t: 'Vaqti belgilangan', h: ['rejada'] },
  { k: 'elon', t: 'E’lon qilingan', h: ['elon'] },
  { k: 'rad', t: 'Rad etilgan va olingan', h: ['rad', 'olindi'] },
]
const vaqt = (s?: string | null) => (s ? new Date(s).toLocaleString('ru-RU', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '')

const BIRDAN = 50

/** Matbuot xizmati navbati: muddati yaqini birinchi */
export default async function Materiallar({ searchParams }: { searchParams: Promise<{ holat?: string; tur?: string; tashkilot?: string; sahifa?: string }> }) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'muharrir') redirect('/boshqaruv')
  const s = await searchParams
  const g = GURUH.find((x) => x.k === s.holat) ?? GURUH[0]
  const payload = await getPayloadClient()
  const hozirgi = new Date()
  const tur = TURLAR.some((t) => t.v === s.tur) ? s.tur : undefined
  // varaqlardagi sonlar ham tanlangan tur va tashkilot bo‘yicha: ro‘yxat bilan bir xil chiqadi
  const shart = (h: (typeof GURUH)[number]['h']): Where => ({ and: [{ status: { in: h } }, ...(tur ? [{ kind: { equals: tur } }] : []), ...(s.tashkilot ? [{ place: { equals: s.tashkilot.slice(0, 200) } }] : [])] })
  const sahifa = Math.max(1, Number.parseInt(s.sahifa ?? '1', 10) || 1)
  const o = { overrideAccess: true } as const
  const [r, sonlar, xodimlar, tuzatish] = await Promise.all([
    payload.find({ collection: 'org-materials', where: shart(g.h), sort: g.k ? '-updatedAt' : 'dueAt', limit: BIRDAN, page: sahifa, depth: 1, ...o }),
    Promise.all(GURUH.map((x) => payload.count({ collection: 'org-materials', where: shart(x.h), ...o }).then((n) => n.totalDocs))),
    user.role === 'admin' ? payload.find({ collection: 'users', where: { role: { equals: 'muharrir' } }, sort: 'name', limit: 50, depth: 0, pagination: false, ...o }).then((x) => x.docs) : [],
    payload.find({ collection: 'org-logs', where: { and: [{ act: { equals: 'Tuzatish so‘radi' } }, { createdAt: { greater_than: new Date(hozirgi.getTime() - 14 * 86_400_000).toISOString() } }] }, sort: '-createdAt', limit: 20, depth: 1, pagination: false, ...o }).then((x) => x.docs),
  ])
  const hozir = hozirgi.toISOString()
  const href = (p: Record<string, string | undefined>) => `/boshqaruv/materiallar?${new URLSearchParams(Object.entries({ holat: g.k || undefined, tur, tashkilot: s.tashkilot, ...p }).filter((x): x is [string, string] => !!x[1]))}`
  return (
    <>
      <Top title="Tashkilot materiallari" crumbs={[{ t: 'Sayt' }, { t: 'Tashkilot materiallari' }]} />
      <div className="content yks">
        <nav className="yks__n" aria-label="Holati">{GURUH.map((x, i) => <Link key={x.k} className={`btn btn-sm ${x === g ? 'btn-primary' : 'btn-ghost'}`} aria-current={x === g ? 'page' : undefined} href={href({ holat: x.k || undefined })}>{x.t} {sonlar[i]}</Link>)}</nav>
        <nav className="yks__n" aria-label="Turi">
          <Link className={`chip-l${tur ? '' : ' on'}`} href={href({ tur: undefined })}>Hamma turlar</Link>
          {TURLAR.map((t) => <Link key={t.v} className={`chip-l${tur === t.v ? ' on' : ''}`} href={href({ tur: t.v })}>{t.t}</Link>)}
          {s.tashkilot && <Link className="chip-l on" href={href({ tashkilot: undefined })}>{s.tashkilot} ✕</Link>}
        </nav>
        {!g.k && tuzatish.length > 0 && (
          <section className="card yks__k">
            <h2>Tuzatish so‘ralgan</h2>
            <ul className="yks__l">{tuzatish.map((t) => <li key={t.id}><Link href={`/boshqaruv/materiallar/${idOl(t.material)}`}>{typeof t.material === 'object' ? t.material.title : 'Material'}</Link><span>{t.note}</span></li>)}</ul>
          </section>
        )}
        {r.docs.length ? (
          <ul className="mt-ro">
            {r.docs.map((m) => {
              const p = idOl(m.photos?.[0]?.photo)
              const kech = !g.k && !!m.dueAt && m.dueAt < hozir
              return (
                <li key={m.id}>
                  <Link className="card" href={`/boshqaruv/materiallar/${m.id}`}>
                    <span className="mt-ro-r">{p && <img src={`/api/material/rasm/${p}`} alt="" loading="lazy" />}</span>
                    <span className="mt-ro-m"><b>{m.title}</b><small>{turi(m.kind).t}. {m.place}. Muallif: {m.authorName}</small></span>
                    <span className="mt-ro-h">
                      {g.k ? <span>{HOLATLAR[m.status][0]}</span> : <span className={kech ? 'mtp__kech' : undefined}>{kech ? 'Muddati o‘tgan' : 'Muddati'}: {vaqt(m.dueAt)}</span>}
                      <small>{m.status === 'korilmoqda' && m.reviewer && typeof m.reviewer === 'object' ? `Ko‘rmoqda: ${m.reviewer.name}` : g.k === 'rejada' ? vaqt(m.scheduledAt) : m.quality ? `Sifati: ${m.quality}` : ''}</small>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        ) : (
          <div className="card empty-state">{g.k ? 'Bu yerda material yo‘q.' : 'Navbatda material yo‘q.'}</div>
        )}
        <Varaqlar sahifa={r.page ?? 1} sahifalar={r.totalPages} jami={r.totalDocs} birdan={BIRDAN} href={(n) => href({ sahifa: n > 1 ? String(n) : undefined })} />
        {user.role === 'admin' && !g.k && <BolimTugmasi ochiq={await materialYoqilgan()} />}
        {user.role === 'admin' && !g.k && <Vakolatlar l={xodimlar.map((u) => ({ id: u.id, name: u.name, ha: elonHuquqi(u), muddat: u.elonMuddat ? new Date(u.elonMuddat).toLocaleDateString('ru-RU', { timeZone: 'Asia/Tashkent' }) : '' }))} />}
      </div>
    </>
  )
}
