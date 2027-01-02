import Link from 'next/link'
import { redirect } from 'next/navigation'

import { Top } from '@/components/boshqaruv/Shell'
import { requireUser } from '@/lib/boshqaruv/auth'
import { sanaVaqt } from '@/lib/boshqaruv/vaqt'
import { paneldagi } from '@/lib/tuzilma/baza'
import { joyi, turi, TUZILMA_HOLATI, type TuzilmaHolati, yonalish } from '@/lib/tuzilma/tur'

export const metadata = { title: 'Talabalar tuzilmalari' }

const BOLIM: { k: string; t: string; s: TuzilmaHolati[] }[] = [
  { k: '', t: 'Qaror kutmoqda', s: ['kengashda'] },
  { k: 'yetakchida', t: 'Yetakchida', s: ['yetakchida', 'tuzatish'] },
  { k: 'reyestr', t: 'Reyestr', s: ['qabul'] },
  { k: 'yakunlangan', t: 'Rad etilgan va chiqarilgan', s: ['rad', 'bekor'] },
]

/** Talabalar tuzilmalari: arizalar navbati va reyestr. Faqat administrator */
export default async function Tuzilmalar({ searchParams }: { searchParams: Promise<{ bolim?: string; q?: string }> }) {
  const user = await requireUser()
  if (user.role !== 'admin') redirect('/boshqaruv')
  const { bolim = '', q = '' } = await searchParams
  const b = BOLIM.find((x) => x.k === bolim) ?? BOLIM[0]
  const sonlar = await Promise.all(BOLIM.map((x) => paneldagi(x.s)))
  const k = q.trim().toLowerCase()
  const l = sonlar[BOLIM.indexOf(b)].filter((x) => !k || `${x.toliq} ${x.place} ${x.rahbar} ${x.certNo}`.toLowerCase().includes(k))
  return (
    <>
      <Top title="Talabalar tuzilmalari" crumbs={[{ t: 'Odamlar va tashkilotlar' }, { t: 'Talabalar tuzilmalari' }]} />
      <div className="content yks tb">
        <nav className="yks__n" aria-label="Bo‘limlar">
          {BOLIM.map((x, i) => <Link key={x.k} className={`btn btn-sm ${b === x ? 'btn-primary' : 'btn-ghost'}`} aria-current={b === x ? 'page' : undefined} href={`/boshqaruv/tuzilmalar${x.k ? `?bolim=${x.k}` : ''}`}>{x.t}: {sonlar[i].length}</Link>)}
        </nav>
        <form className="yks__n" role="search">
          {b.k && <input type="hidden" name="bolim" value={b.k} />}
          <input className="inp" type="search" name="q" defaultValue={q} placeholder="Nomi, tashkiloti, rahbari yoki raqami" aria-label="Qidirish" />
          <button className="btn btn-sm btn-ghost">Qidirish</button>
        </form>
        {l.length ? (
          <div className="card tb__k tb__j is-karta">
            <table>
              <thead><tr><th>Tuzilma</th><th>Turi va yo‘nalishi</th><th>Rahbari</th><th>A’zolari</th><th>{b.k === 'reyestr' ? 'Raqami' : 'Holati'}</th></tr></thead>
              <tbody>
                {l.map((x) => (
                  <tr key={x.id}>
                    <td><Link href={`/boshqaruv/tuzilmalar/${x.id}`}><b>{x.toliq}</b></Link><small>{joyi(x)}</small></td>
                    <td data-t="Turi va yo‘nalishi">{turi(x.kind).t}<small>{yonalish(x.direction).t}</small></td>
                    <td data-t="Rahbari">{x.rahbar}</td>
                    <td data-t="A’zolari">{x.azo}</td>
                    <td data-t="Holati">{x.certNo && x.status === 'qabul' ? x.certNo : TUZILMA_HOLATI[x.status].t}<small>{sanaVaqt(x.sana)}</small></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="card empty-state">{k ? 'Hech narsa topilmadi.' : b.k === '' ? 'Qaror kutayotgan ariza yo‘q.' : 'Bu bo‘lim hozircha bo‘sh.'}</div>
        )}
      </div>
    </>
  )
}
