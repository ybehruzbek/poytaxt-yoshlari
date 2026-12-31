import Link from 'next/link'
import { redirect } from 'next/navigation'

import { Top } from '@/components/boshqaruv/Shell'
import { requireUser } from '@/lib/boshqaruv/auth'
import { obroReytingi } from '@/lib/boshqaruv/tadbir'
import { DOST_BALL, DOST_MAX, VAZIFA } from '@/lib/tadbir/ball'

import '@/components/boshqaruv/tadbir.css'

export const metadata = { title: 'Yoshlar reytingi' }

/** Kim nechta tadbirda qatnashgan, yordam bergan va kimlarni olib kelgan. Faqat xodimlar uchun: a’zo o‘z o‘rnini kabinetida ko‘radi */
export default async function Obro({ searchParams }: { searchParams: Promise<{ davr?: string }> }) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'operator') redirect('/boshqaruv')
  const hammasi = (await searchParams).davr === 'hammasi'
  const l = await obroReytingi(hammasi)
  return (
    <>
      <Top title="Yoshlar reytingi" crumbs={[{ t: 'Tadbirlar', href: '/boshqaruv/tadbirlar' }, { t: 'Yoshlar reytingi' }]} />
      <div className="content tb">
        <nav className="tb__t" aria-label="Davr">
          <Link className={`btn btn-sm ${hammasi ? 'btn-ghost' : 'btn-primary'}`} href="/boshqaruv/tadbirlar/obro">Shu yil</Link>
          <Link className={`btn btn-sm ${hammasi ? 'btn-primary' : 'btn-ghost'}`} href="/boshqaruv/tadbirlar/obro?davr=hammasi">Butun davr</Link>
        </nav>
        <div className="card tb__k">
          <h2>Ball qanday hisoblanadi</h2>
          <p>{Object.values(VAZIFA).map((v, i) => `${i ? v.t.toLowerCase() : v.t}: ${v.b}`).join(', ')}, olib kelgan do‘sti: {DOST_BALL} (bir tadbirdan ko‘pi bilan {DOST_MAX} kishi). Ball faqat kelgani tasdiqlanganda beriladi.</p>
        </div>
        <div className="card tb__k tb__j">
          {l.length ? (
            <table>
              <thead><tr><th>O‘rni</th><th>Yosh</th><th>Ball</th><th>Qatnashdi</th><th>Yordam berdi</th><th>Volontyor</th><th>Tashkil etdi</th><th>Olib keldi</th><th>Va’dasida turishi</th></tr></thead>
              <tbody>{l.map((x) => <tr key={x.chat}><td>{x.orin}</td><td><b>{x.ism}</b><small>{x.joy}</small></td><td><b>{x.ball}</b></td><td>{x.qatnashchi}</td><td>{x.yordamchi}</td><td>{x.volontyor}</td><td>{x.tashkilotchi}</td><td>{x.keldiDost}{x.chaqirdi > x.keldiDost && <small>chaqirgan: {x.chaqirdi}</small>}</td><td>{x.ishonch === null ? '' : `${x.ishonch}%`}</td></tr>)}</tbody>
            </table>
          ) : (
            <p>Hozircha ball yig‘ilmagan. Birinchi tadbir davomatidan keyin ro‘yxat shu yerda paydo bo‘ladi.</p>
          )}
        </div>
      </div>
    </>
  )
}
