import Link from 'next/link'
import { redirect } from 'next/navigation'

import { Icon } from '@/components/boshqaruv/Icon'
import { Top } from '@/components/boshqaruv/Shell'
import { TadbirShakli } from '@/components/boshqaruv/TadbirPanel'
import { requireUser } from '@/lib/boshqaruv/auth'
import { tadbirlar } from '@/lib/boshqaruv/tadbir'
import { ottlarRoyxati } from '@/lib/guvohnoma/ottlar'
import { HOLATI } from '@/lib/tadbir/ball'
import { kuni, soati } from '@/lib/tadbir/xabar'

export const metadata = { title: 'Tadbirlar' }

/** Tadbirlar: taklif, ro‘yxat va davomat. Saytdagi tadbirlar arxivi alohida (“Sayt → Faoliyat → Tadbirlar”) */
export default async function Tadbirlar() {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'operator') redirect('/boshqaruv')
  const [l, ottlar] = await Promise.all([tadbirlar(), ottlarRoyxati()])
  return (
    <>
      <Top title="Tadbirlar" crumbs={[{ t: 'Odamlar va tashkilotlar' }, { t: 'Tadbirlar' }]}><Link className="btn btn-sm btn-ghost" href="/boshqaruv/tadbirlar/obro">Yoshlar reytingi</Link></Top>
      <div className="content tb">
        <details className="card tb__k" open={!l.length}>
          <summary className="btn btn-sm btn-primary"><Icon name="plus" size={16} />Yangi tadbir</summary>
          <div style={{ marginTop: 16 }}><TadbirShakli ottlar={[...new Set(ottlar.flatMap((h) => h.ott))]} /></div>
        </details>
        {l.length > 0 && (
          <div className="card tb__k tb__j is-karta">
            <table>
              <thead><tr><th>Tadbir</th><th>Holati</th><th>Ro‘yxatda</th><th>Boradi</th><th>Navbatda</th><th>Keldi</th></tr></thead>
              <tbody>{l.map((x) => <tr key={x.id}><td><Link href={`/boshqaruv/tadbirlar/${x.id}`}><b>{x.title}</b></Link><small>{kuni(x.start)}, soat {soati(x.start)}. {x.place}</small></td><td data-t="Holati">{HOLATI[x.status]}</td><td data-t="Ro‘yxatda">{x.taklif}</td><td data-t="Boradi">{x.boradi}</td><td data-t="Navbatda">{x.navbat}</td><td data-t="Keldi">{x.keldi}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}
