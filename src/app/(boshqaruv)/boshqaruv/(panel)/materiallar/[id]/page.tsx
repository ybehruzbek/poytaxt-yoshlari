import { notFound, redirect } from 'next/navigation'

import { MaterialPanel } from '@/components/boshqaruv/MaterialPanel'
import { Top } from '@/components/boshqaruv/Shell'
import { Tarix } from '@/components/material/Tarix'
import { requireUser } from '@/lib/boshqaruv/auth'
import { saytHavolasi } from '@/lib/material/havola'
import { elonHuquqi, idOl, materialTop, mazmunOl, oxshashlar, tarix } from '@/lib/material/oqim'
import { bahoTogri, HOLATLAR, tekshiriladi, type Tur, turi } from '@/lib/material/tur'

export const metadata = { title: 'Material' }

export default async function MaterialRoute({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'muharrir') redirect('/boshqaruv')
  const m = await materialTop(Number((await params).id))
  if (!m || m.status === 'qoralama') notFound()
  const [l, oxsh, havola] = await Promise.all([tarix(m.id), tekshiriladi(m.status) ? oxshashlar(m) : [], saytHavolasi(m)])
  const r = m.reviewer && typeof m.reviewer === 'object' ? m.reviewer : null
  const yangi = !!m.reviewAt && Date.parse(m.reviewAt) > new Date().getTime() - 30 * 60_000
  const boshqasi = m.status === 'korilmoqda' && r && r.id !== user.id && yangi ? r.name : ''
  return (
    <>
      <Top title={turi(m.kind).t} crumbs={[{ t: 'Tashkilot materiallari', href: '/boshqaruv/materiallar' }, { t: turi(m.kind).t }]}>
        {havola && <a className="btn btn-ghost" href={havola} target="_blank" rel="noopener noreferrer">Saytda ochish</a>}
      </Top>
      <div className="content yks">
        <section className="card yks__k">
          <h2>{m.title}</h2>
          <p>{m.place}. Muallif: {m.authorName}. Holati: {HOLATLAR[m.status][0].toLocaleLowerCase('uz')}</p>
          {oxsh.length > 0 && <div className="mtp__og"><b>O‘xshash material bor:</b><ul>{oxsh.map((x) => <li key={x.href}><a href={x.href} target="_blank" rel="noopener noreferrer">{x.title}</a> ({x.org}, {x.foiz} foiz)</li>)}</ul></div>}
        </section>
        <MaterialPanel versiya={`${m.status}:${m.updatedAt}`} id={m.id} tur={m.kind as Tur} holat={m.status} asl={mazmunOl(m)} org={m.place} meniki={m.status === 'korilmoqda' && idOl(m.reviewer) === user.id} boshqasi={boshqasi} huquq={elonHuquqi(user)} baho={bahoTogri(m.scores) ? m.scores : null} />
        <section className="card yks__k"><h2>Tarixi</h2><Tarix l={l} /></section>
      </div>
    </>
  )
}
