import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { Top } from '@/components/boshqaruv/Shell'
import { QatnashchilarJadvali, QoldaQoshish, TadbirAmallari, TadbirShakli, XodimSkaneri } from '@/components/boshqaruv/TadbirPanel'
import { requireUser } from '@/lib/boshqaruv/auth'
import { chaqirganlar, qatnashchilar } from '@/lib/boshqaruv/tadbir'
import { ottlarRoyxati } from '@/lib/guvohnoma/ottlar'
import { HOLATI, KIMGA } from '@/lib/tadbir/ball'
import { davomatVaqti, otgan, tadbirOl } from '@/lib/tadbir/baza'
import { kuni, soati } from '@/lib/tadbir/xabar'

export const metadata = { title: 'Tadbir' }

export default async function Tadbir({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'operator') redirect('/boshqaruv')
  const t = await tadbirOl(Number((await params).id))
  if (!t) notFound()
  const [l, ottlar] = await Promise.all([qatnashchilar(t.id), ottlarRoyxati()])
  const kim = chaqirganlar(l)
  const boradi = l.filter((x) => x.holat === 'boradi').length
  const keldi = l.filter((x) => x.keldi).length
  const baho = l.filter((x) => x.baho)
  const yopiq = t.status === 'yakunlandi' || t.status === 'bekor'
  const [y, o, k] = kuni(t.start).split('.').reverse()
  const davomat = !yopiq && davomatVaqti(t)
  return (
    <>
      <Top keng title={t.title} sub={`${kuni(t.start)}, soat ${soati(t.start)}–${soati(t.end)}. ${t.place}. ${HOLATI[t.status]}, ${KIMGA[t.audience].toLowerCase()}`} crumbs={[{ t: 'Tadbirlar', href: '/boshqaruv/tadbirlar' }, { t: 'Tadbir' }]}>
        <Link className="btn btn-sm btn-primary" href={`/boshqaruv/tadbirlar/${t.id}/ekran`}>Zal uchun QR ekran</Link>
      </Top>
      <div className="content tb">
        <div className="tb__s">
          <div><b>{l.length}</b><span>ro‘yxatda jami</span></div>
          <div><b>{boradi}{t.limit ? ` / ${t.limit}` : ''}</b><span>boradi</span></div>
          <div><b>{keldi}</b><span>keldi{boradi ? `, ${Math.round((keldi / boradi) * 100)}%` : ''}</span></div>
          <div><b>{l.filter((x) => x.keldi && x.vazifa !== 'qatnashchi').length}</b><span>yordam bergan</span></div>
          <div><b>{l.filter((x) => x.keldi && x.chaqirgan).length}</b><span>do‘sti olib kelgan</span></div>
          <div><b>{baho.length ? (baho.reduce((s, x) => s + x.baho, 0) / baho.length).toFixed(1).replace('.', ',') : '–'}</b><span>o‘rtacha baho</span></div>
        </div>
        <TadbirAmallari id={t.id} status={t.status} tugadi={otgan(t)} yuborildi={!t.inviteAt ? 'yoq' : t.inviteDone ? 'tugadi' : 'ketmoqda'} />
        {davomat && <XodimSkaneri id={t.id} />}
        <QatnashchilarJadvali id={t.id} l={l} tahrir={!yopiq} tugadi={otgan(t)} />
        {kim.length > 0 && (
          <div className="card tb__k tb__j">
            <h2>Kim orqasidan necha kishi</h2>
            <table>
              <thead><tr><th>Chaqirgan odam</th><th>Havolasini ochgan</th><th>Boradi</th><th>Keldi</th></tr></thead>
              <tbody>{kim.map((x) => <tr key={x.id}><td><b>{x.ism}</b></td><td>{x.jami}</td><td>{x.boradi}</td><td>{x.keldi}</td></tr>)}</tbody>
            </table>
          </div>
        )}
        {!yopiq && <QoldaQoshish id={t.id} />}
        {!yopiq && (
          <details className="card tb__k">
            <summary><b>Tadbir ma’lumotini tahrirlash</b></summary>
            <div style={{ marginTop: 16 }}>
              <TadbirShakli id={t.id} ottlar={[...new Set(ottlar.flatMap((h) => h.ott))]} x={{ title: t.title, text: t.text ?? '', kun: `${y}-${o}-${k}`, boshi: soati(t.start), oxiri: soati(t.end), place: t.place, map: t.map ?? '', audience: t.audience, places: Array.isArray(t.places) ? (t.places as string[]) : [], limit: t.limit ? String(t.limit) : '', friends: t.friends !== false }} />
            </div>
          </details>
        )}
      </div>
    </>
  )
}
