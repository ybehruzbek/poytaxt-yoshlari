import Link from 'next/link'
import { redirect } from 'next/navigation'

import { Top } from '@/components/boshqaruv/Shell'
import { OlinganSuratlar, SuratTekshiruvi } from '@/components/boshqaruv/Suratlar'
import { requireUser } from '@/lib/boshqaruv/auth'
import { olinganSuratlar, suratNavbati, suratSoni } from '@/lib/boshqaruv/suratlar'
import { SAQLASH_KUNI } from '@/lib/guvohnoma/surat-cheklov'

import '@/components/boshqaruv/suratlar.css'

export const metadata = { title: 'Suratlarni tekshirish' }

const YOL = '/boshqaruv/suratlar'
const BOLIM = [{ v: 'azo', t: 'A’zolar' }, { v: 'volontyor', t: 'Volontyorlar' }, { v: 'rahbar', t: 'Yetakchi va koordinatorlar' }] as const

/** Guvohnomalardagi yangi suratlar: mos emasi sababi bilan belgilanadi, qolgani bir bosishda mos deb yoziladi */
export default async function Suratlar({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'operator') redirect('/boshqaruv')
  const { bolim } = await searchParams
  const bolimlar = BOLIM.filter((b) => b.v !== 'rahbar' || user.role === 'admin')
  const b = bolimlar.find((x) => x.v === bolim)?.v ?? 'azo'
  const olingan = bolim === 'olingan'
  const [son, l] = await Promise.all([suratSoni(), olingan ? olinganSuratlar() : suratNavbati(b)])
  return (
    <>
      <Top title="Suratlarni tekshirish" crumbs={[{ t: 'Odamlar va tashkilotlar' }, { t: 'Suratlarni tekshirish' }]} />
      <div className="content srt">
        <nav className="seg" aria-label="Bo‘limlar">
          {bolimlar.map((x) => (
            <Link key={x.v} href={`${YOL}?bolim=${x.v}`} className={!olingan && x.v === b ? 'is-act' : undefined} aria-current={!olingan && x.v === b ? 'page' : undefined}>{x.t} <em>{son[x.v]}</em></Link>
          ))}
          <Link href={`${YOL}?bolim=olingan`} className={olingan ? 'is-act' : undefined} aria-current={olingan ? 'page' : undefined}>Olib tashlanganlar</Link>
        </nav>
        {olingan ? <OlinganSuratlar l={user.role === 'admin' ? l : l.filter((x) => x.tur !== 'rahbar')} kun={SAQLASH_KUNI} /> : <SuratTekshiruvi key={b} l={l} rahbar={b === 'rahbar'} jami={son[b]} />}
      </div>
    </>
  )
}
