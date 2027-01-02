'use client'

import { useMemo, useState } from 'react'

import { toJoriyAlifbo } from '@/lib/alifbo'
import { TUZILMA_TURI, YONALISH } from '@/lib/tuzilma/tur'

import { type KartaQatori, TuzilmaKartalari } from './Kartalar'

const soz = (s: string) => toJoriyAlifbo(s).toLowerCase().replace(/[‘’“”]/g, '')
const QADAM = 24

/** Ro‘yxatdan o‘tgan tuzilmalar: nomi, tashkiloti, turi va yo‘nalishi bo‘yicha qidiruv */
export function Reyestr({ l, asos, boshJoy = '' }: { l: KartaQatori[]; asos: string; /** manzildagi ?joy= */ boshJoy?: string }) {
  const [q, setQ] = useState('')
  const [joy, setJoy] = useState(boshJoy)
  const [kind, setKind] = useState('')
  const [dir, setDir] = useState('')
  const [son, setSon] = useState(QADAM)
  const joylar = useMemo(() => [...new Set(l.map((x) => x.joy))].sort((a, b) => a.localeCompare(b, 'uz')), [l])
  const k = soz(q.trim())
  const r = l.filter((x) => (!k || soz(`${x.nom} ${x.joy} ${x.no}`).includes(k)) && (!joy || x.joy === joy) && (!kind || x.kind === kind) && (!dir || x.direction === dir))
  const saralangan = !!(k || joy || kind || dir)
  if (!l.length) return <p className="ts-bosh" role="status">Hali ro‘yxatdan o‘tgan tuzilma yo‘q.</p>
  return (
    <>
      <div className="ts-filtr" role="search">
        <input type="search" value={q} onChange={(e) => (setQ(e.target.value), setSon(QADAM))} placeholder="Qidiruv: tuzilma nomi" aria-label="Tuzilma nomi yoki raqami" />
        <select value={dir} onChange={(e) => (setDir(e.target.value), setSon(QADAM))} aria-label="Yo‘nalishi">
          <option value="">Barcha yo‘nalishlar</option>
          {YONALISH.filter((t) => l.some((x) => x.direction === t.v)).map((t) => <option key={t.v} value={t.v}>{t.t}</option>)}
        </select>
        <select value={joy} onChange={(e) => (setJoy(e.target.value), setSon(QADAM))} aria-label="Tashkilot">
          <option value="">Barcha tashkilotlar</option>
          {joylar.map((x) => <option key={x}>{x}</option>)}
        </select>
        <select value={kind} onChange={(e) => (setKind(e.target.value), setSon(QADAM))} aria-label="Turi">
          <option value="">Barcha turlar</option>
          {TUZILMA_TURI.filter((t) => l.some((x) => x.kind === t.v)).map((t) => <option key={t.v} value={t.v}>{t.t}</option>)}
        </select>
      </div>
      <p className="ts-nechta" role="status">
        <span>{r.length ? `${r.length} ta tuzilma` : 'Bunday tuzilma topilmadi.'}</span>
        {saralangan && <button type="button" onClick={() => (setQ(''), setJoy(''), setKind(''), setDir(''))}>Saralashni bekor qilish</button>}
      </p>
      <TuzilmaKartalari l={r.slice(0, son)} asos={asos} />
      {r.length > son && <p className="ts-yana"><button type="button" className="btn btn-outline" onClick={() => setSon(son + QADAM)}>{`Yana ko‘rsatish: ${r.length - son}`}</button></p>}
    </>
  )
}
