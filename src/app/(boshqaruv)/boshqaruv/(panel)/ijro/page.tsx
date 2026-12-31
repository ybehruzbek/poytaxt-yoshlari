import Link from 'next/link'
import { redirect } from 'next/navigation'

import { Top } from '@/components/boshqaruv/Shell'
import { requireUser } from '@/lib/boshqaruv/auth'
import { IJRO_BOLIM, ijroRoyxati, type IjroBolimi } from '@/lib/boshqaruv/ijro'

export const metadata = { title: 'Murojaatlar ijrosi' }

/** Yetakchilarga yo‘naltirilgan murojaatlar: kimda, muddati, natijasi. “Yetakchiga yozilgan” — a’zolar botda o‘z yetakchisiga yuborganlari */
export default async function Ijro({ searchParams }: { searchParams: Promise<{ bolim?: string }> }) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'operator') redirect('/boshqaruv')
  const { bolim = '' } = await searchParams
  const b = (Object.hasOwn(IJRO_BOLIM, bolim) ? bolim : 'yetakchida') as IjroBolimi
  const { l, sonlar, ottlar } = await ijroRoyxati(b)
  return (
    <>
      <Top title="Murojaatlar ijrosi" crumbs={[{ t: 'Ish navbati' }, { t: 'Murojaatlar ijrosi' }]} />
      <div className="content yks">
        <nav className="yks__n" aria-label="Bo‘limlar">
          {(Object.keys(IJRO_BOLIM) as IjroBolimi[]).map((k) => (
            <Link key={k} className={`btn btn-sm ${b === k ? 'btn-primary' : 'btn-ghost'}`} aria-current={b === k ? 'page' : undefined} href={`/boshqaruv/ijro?bolim=${k}`}>{IJRO_BOLIM[k]}: {sonlar[k]}</Link>
          ))}
        </nav>
        {l.map((x) => (
          <article key={`${x.tur}${x.id}`} className="card yks__k">
            <h2>{x.tur === 'kengash' ? <Link href={`/boshqaruv/kiruvchi/murojaatlar?holat=all&id=${x.id}`}>№ {x.id}: {x.ism}</Link> : user.role === 'admin' ? <Link href={`/boshqaruv/yetakchi-kabinetlari?bolim=yozishma&id=${x.id}`}>{x.ism}</Link> : x.ism}</h2>
            <p>{x.mavzu}, {x.ott}. Kelgan sana: {x.sana}{x.muddat && `, muddati: ${x.muddat}`}</p>
            <p><span className={`pill t-${x.kech ? 'pink' : 'blue'}`}>{x.kech ? 'Muddati o‘tgan' : x.holat}</span></p>
            {x.natija && <p className="yks__m">{x.natija}</p>}
          </article>
        ))}
        {!l.length && <div className="card empty-state">Bu bo‘limda murojaat yo‘q.</div>}
        {b !== 'azo' && ottlar.length > 0 && (
          <div className="card yks__k ij__j">
            <h2>Tashkilotlar bo‘yicha</h2>
            <table>
              <thead><tr><th>Tashkilot</th><th>Ishda</th><th>Muddati o‘tgan</th><th>Yakunlangan</th><th>O‘rtacha muddat</th></tr></thead>
              <tbody>{ottlar.map((x) => <tr key={x.ott}><td>{x.ott}</td><td>{x.ishda}</td><td>{x.kech}</td><td>{x.tugagan}</td><td>{x.kun === null ? '' : `${String(x.kun).replace('.', ',')} kun`}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}
