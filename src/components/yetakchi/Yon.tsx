'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'

import { yetakchiChiqish } from '@/app/(frontend)/actions/yetakchi'
import { AlifboTanlov } from '@/components/site/AlifboTanlov'
import { Chiq } from '@/components/kabinet/Chiq'

import { Belgi, type BelgiNomi } from './belgi'

type Son = { xabar: number; murojaat: number; koordinator: number; bosqich: number; material: number }
const HAMMASI: { y: string; t: string; b: BelgiNomi; n?: keyof Son }[] = [
  { y: '', t: 'Umumiy', b: 'umumiy' },
  { y: '/statistika', t: 'Statistika', b: 'statistika' },
  { y: '/materiallar', t: 'Materiallar', b: 'materiallar', n: 'material' },
  { y: '/reyting', t: 'Reyting', b: 'bosqichlar' },
  { y: '/azolar', t: 'A’zolar', b: 'azolar' },
  { y: '/xabarlar', t: 'Xabarlar', b: 'xabarlar', n: 'xabar' },
  { y: '/murojaatlar', t: 'Murojaatlar', b: 'murojaatlar', n: 'murojaat' },
  { y: '/elon', t: 'E’lon yuborish', b: 'elon' },
  { y: '/koordinatorlar', t: 'Koordinatorlar', b: 'koordinatorlar', n: 'koordinator' },
  { y: '/bosqichlar', t: 'Bosqich arizalari', b: 'ariza', n: 'bosqich' },
  { y: '/tarix', t: 'O‘zgarishlar tarixi', b: 'tarix' },
  { y: '/malumotlarim', t: 'Mening sahifam', b: 'malumotlarim' },
  { y: '/sozlamalar', t: 'Sozlamalar', b: 'sozlamalar' },
]
/** A’zolikdagi shaxsiy kabinet: guvohnomalar, portfolio, yutuqlar */
const SHAXSIY = '/uz/kabinet'
/** Telefonda pastki qatorda turadigan bo‘limlar */
const ASOSIY = ['', '/koordinatorlar', '/murojaatlar', '/xabarlar']
const QISQA: Record<string, string> = { '/koordinatorlar': 'Koordinator' }

/** Chapdagi menyu; telefonda pastki qator va “Boshqa” ro‘yxati */
export function Yon({ asos, ism, ott, surat, n, muallif, material }: { asos: string; ism: string; ott: string; surat: string; n: Son; muallif: boolean; material: boolean }) {
  const L = HAMMASI.filter((x) => (material || (x.y !== '/materiallar' && x.y !== '/reyting')) && (!muallif || x.y === '/materiallar' || x.y === '/sozlamalar'))
  const p = usePathname()
  const router = useRouter()
  // oyna ochiq turganda yangi xabarlar soni o‘zi yangilanadi; ko‘rinmayotgan oyna serverni band qilmaydi
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === 'visible' && router.refresh(), 30_000)
    return () => clearInterval(t)
  }, [router])
  // “Suratlar” — “Mening sahifam” ichidagi varaq
  const on = (y: string) => (y ? p.startsWith(`${asos}${y}`) || (y === '/malumotlarim' && p.startsWith(`${asos}/sahifa`)) : p === asos)
  const band = (x: (typeof L)[number], qisqa = false) => (
    <Link key={x.y} href={`${asos}${x.y}`} aria-current={on(x.y) ? 'page' : undefined} prefetch={false}>
      <Belgi n={x.b} />
      <span>{(qisqa && QISQA[x.y]) || x.t}</span>
      {x.n && n[x.n] > 0 && <em>{n[x.n]}</em>}
    </Link>
  )
  const shaxsiy = (
    <Link href={SHAXSIY} prefetch={false}>
      <Belgi n="malumotlarim" />
      <span>Shaxsiy kabinetim</span>
    </Link>
  )
  const pastda = muallif ? L : L.filter((x) => ASOSIY.includes(x.y))
  const qolgan = L.filter((x) => !pastda.includes(x))
  const boshqada = qolgan.reduce((s, x) => s + (x.n ? n[x.n] : 0), 0)
  return (
    <>
      <aside className="yk-yon">
        <Link href="/uz" className="yk-logo" aria-label="Saytga o‘tish">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/logo-uz.webp" width={124} height={56} alt="" />
        </Link>
        <nav aria-label="Kabinet bo‘limlari">
          {L.map((x) => band(x))}
          {shaxsiy}
          <Chiq amal={yetakchiChiqish} izoh="Kabinet hamma qurilmalarda yopiladi." />
        </nav>
        <AlifboTanlov />
        <Link href={`${asos}/${muallif ? 'sozlamalar' : 'malumotlarim'}`} className="yk-men" prefetch={false}>
          <span className="yk-rasm">
            {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy surat, umumiy rasm keshiga tushmasin */}
            {surat && <img src={surat} alt="" />}
          </span>
          <span>
            <b>{ism}</b>
            <small>{ott}</small>
          </span>
        </Link>
      </aside>
      <nav className="yk-past" aria-label="Kabinet bo‘limlari">
        {pastda.map((x) => band(x, true))}
        <details key={p}>
          <summary aria-current={qolgan.some((x) => on(x.y)) ? 'page' : undefined}>
            <Belgi n="boshqa" />
            <span>Boshqa</span>
            {boshqada > 0 && <em>{boshqada}</em>}
          </summary>
          <div>
            {qolgan.map((x) => band(x))}
            {shaxsiy}
            <Chiq amal={yetakchiChiqish} izoh="Kabinet hamma qurilmalarda yopiladi." />
            <AlifboTanlov />
          </div>
        </details>
      </nav>
    </>
  )
}
