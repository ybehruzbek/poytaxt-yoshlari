'use client'

import { useState } from 'react'

import { buYil } from '@/lib/guvohnoma/muddat'

import './sana-uch.css'

const OYLAR = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
const p2 = (n: number) => String(n).padStart(2, '0')
const SOATLAR = Array.from({ length: 24 }, (_, i) => p2(i))
const daqiqalar = (joriy: string) => [...new Set([...Array.from({ length: 12 }, (_, i) => p2(i * 5)), ...(joriy ? [joriy] : [])])].sort()

/**
 * Sana (va vaqt) ro‘yxatlardan tanlanadi. Brauzerning o‘z sana maydoni brauzer tilida chiqadi (“дд.мм.гггг”), shuning uchun ishlatilmaydi.
 * Qiymati o‘sha maydonniki bilan bir xil: “2026-12-31” yoki `vaqt` bilan “2026-12-31T15:00”. To‘liq tanlanmagan bo‘lsa — bo‘sh.
 */
export function SanaUch({ name, qiymat = '', onChange, vaqt, required, yillar }: { name?: string; qiymat?: string; onChange?: (v: string) => void; vaqt?: boolean; required?: boolean; yillar?: [number, number] }) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(qiymat)
  const [x, setX] = useState({ y: m?.[1] ?? '', o: m?.[2] ?? '', k: m?.[3] ?? '', s: m?.[4] ?? '', d: m?.[5] ?? '' })
  const yig = (q: typeof x) => (q.y && q.o && q.k && (!vaqt || (q.s && q.d)) ? `${q.y}-${q.o}-${q.k}${vaqt ? `T${q.s}:${q.d}` : ''}` : '')
  const qoy = (k: keyof typeof x) => (e: React.ChangeEvent<HTMLSelectElement>) => {
    const y = { ...x, [k]: e.target.value }
    // 31-fevral bo‘lmasin: oy almashsa, kun shu oyning oxirgi kunidan oshmaydi
    const kunlar = y.o ? new Date(Number(y.y) || 2024, Number(y.o), 0).getDate() : 31
    if (Number(y.k) > kunlar) y.k = p2(kunlar)
    setX(y)
    onChange?.(yig(y))
  }
  const yil = buYil()
  const [bosh, oxir] = yillar ?? [yil - 1, yil + 2]
  const l = Array.from({ length: oxir - bosh + 1 }, (_, i) => String(oxir - i))
  if (x.y && !l.includes(x.y)) l.push(x.y)
  const t = (nom: string, k: keyof typeof x, band: [string, string][]) => (
    <select aria-label={nom} value={x[k]} onChange={qoy(k)} required={required}>
      <option value="">{nom}</option>
      {band.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
    </select>
  )
  return (
    <span className={`sana-uch${vaqt ? ' is-vaqt' : ''}`} role="group">
      {t('Kun', 'k', Array.from({ length: 31 }, (_, i) => [p2(i + 1), String(i + 1)]))}
      {t('Oy', 'o', OYLAR.map((n, i) => [p2(i + 1), n]))}
      {t('Yil', 'y', l.map((v) => [v, v]))}
      {vaqt && t('Soat', 's', SOATLAR.map((v) => [v, v]))}
      {vaqt && t('Daqiqa', 'd', daqiqalar(x.d).map((v) => [v, v]))}
      {name && <input type="hidden" name={name} value={yig(x)} />}
    </span>
  )
}

/** Soat va daqiqa: “15:00” */
export function SoatTanlov({ qiymat, onChange, className, required }: { qiymat: string; onChange: (v: string) => void; className?: string; required?: boolean }) {
  const [s, setS] = useState(qiymat.split(':')[0] ?? '')
  const [d, setD] = useState(qiymat.split(':')[1] ?? '')
  // soat tanlanishi bilan daqiqa “00” bo‘ladi: ko‘p tadbir butun soatda boshlanadi
  const qoy = (ns: string, nd: string) => {
    const x = ns && !nd ? '00' : nd
    setS(ns)
    setD(x)
    onChange(ns && x ? `${ns}:${x}` : '')
  }
  return (
    <span className="sana-uch is-soat" role="group">
      <select className={className} aria-label="Soat" value={s} onChange={(e) => qoy(e.target.value, d)} required={required}><option value="">Soat</option>{SOATLAR.map((v) => <option key={v}>{v}</option>)}</select>
      <select className={className} aria-label="Daqiqa" value={d} onChange={(e) => qoy(s, e.target.value)} required={required}><option value="">Daqiqa</option>{daqiqalar(d).map((v) => <option key={v}>{v}</option>)}</select>
    </span>
  )
}
