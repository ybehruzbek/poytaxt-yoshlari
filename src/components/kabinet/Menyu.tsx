'use client'

import { qoralamaOchir } from '@/components/tuzilma/qoralama'
import Link from 'next/link'

import { kabinetChiqish } from '@/app/(frontend)/actions/kabinet'
import { AlifboTanlov } from '@/components/site/AlifboTanlov'

import { Belgi, type Bolim, BOLIMLAR } from './bolimlar'
import { Chiq } from './Chiq'

/** Kompyuterda ingichka menyuda turadiganlari; qolgani “Boshqa” ichida, “Sozlamalar” eng pastda */
const MENYU_AZO: Bolim[] = ['', 'guvohnomalarim', 'xabarlar', 'tadbirlar', 'yutuqlarim', 'malumotlarim']
/** Telefonda pastki qatorda */
const PASTKI_AZO: Bolim[] = ['', 'guvohnomalarim', 'xabarlar', 'tadbirlar']
const MENYU_RAHBAR: Bolim[] = ['', 'tuzilmam', 'guvohnomalarim', 'xabarlar', 'tadbirlar', 'malumotlarim']
const PASTKI_RAHBAR: Bolim[] = ['', 'tuzilmam', 'guvohnomalarim', 'xabarlar']
const QISQA: Partial<Record<Bolim, string>> = { guvohnomalarim: 'Guvohnoma', yutuqlarim: 'Yutuqlar', malumotlarim: 'Ma’lumotlar' }
const chiqish = () => (qoralamaOchir(), kabinetChiqish(false))

export function Menyu({ asos, b, anketa, tuzilma }: { asos: string; b: Bolim; anketa: boolean; /** tuzilma rahbari: bo‘limi asosiy menyuda turadi */ tuzilma: boolean }) {
  const MENYU = tuzilma ? MENYU_RAHBAR : MENYU_AZO
  const PASTKI = tuzilma ? PASTKI_RAHBAR : PASTKI_AZO
  const hammasi = BOLIMLAR.filter((x) => x.v !== 'anketa' || anketa)
  const band = (v: Bolim, qisqa = false) => {
    const x = hammasi.find((y) => y.v === v)
    return (
      x && (
        <Link key={v} href={v ? `${asos}/${v}` : asos} aria-current={v === b ? 'page' : undefined} data-ru={v === 'guvohnomalarim' && qisqa ? 'Карта' : undefined}>
          <Belgi d={x.d} s={22} />
          <span>{(qisqa && QISQA[v]) || x.t}</span>
        </Link>
      )
    )
  }
  // key: bo‘lim almashganda ochiq ro‘yxat yopiladi
  const boshqa = (l: Bolim[], telefon = false) => (
    <details key={b}>
      <summary aria-current={l.includes(b) ? 'page' : undefined}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
          <path d="M5 12h.01M12 12h.01M19 12h.01" />
        </svg>
        <span>Boshqa</span>
      </summary>
      <div className="yk-royx">
        {l.map((v) => band(v))}
        <Chiq amal={chiqish} />
        {telefon && <AlifboTanlov />}
      </div>
    </details>
  )
  const qolgan = (bor: Bolim[]) => hammasi.map((x) => x.v).filter((v) => !bor.includes(v))
  return (
    <>
      <aside className="yk-yon">
        <Link href="/uz" className="yk-logo" aria-label="Saytga o‘tish">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/logo-uz.webp" width={322} height={180} alt="" />
        </Link>
        <nav aria-label="Kabinet bo‘limlari">
          {MENYU.map((v) => band(v, true))}
          {boshqa(qolgan([...MENYU, 'sozlamalar']))}
          <Link href={`${asos}/sozlamalar`} className="is-oxir" aria-current={b === 'sozlamalar' ? 'page' : undefined}>
            <Belgi d={BOLIMLAR.find((x) => x.v === 'sozlamalar')!.d} s={22} />
            <span>Sozlamalar</span>
          </Link>
        </nav>
      </aside>
      <nav className="yk-past" aria-label="Kabinet bo‘limlari">
        {PASTKI.map((v) => band(v, true))}
        {boshqa(qolgan(PASTKI), true)}
      </nav>
    </>
  )
}
