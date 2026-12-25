'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import type { Guvohnoma } from '@/lib/boshqaruv/inbox'
import { setCertRevoked, setMemberLevel, suratniRadEt } from '@/lib/boshqaruv/inbox-actions'
import { DARAJALAR, HOLAT } from '@/lib/guvohnoma/daraja'

import { Icon } from '../Icon'
import { Karta } from './Karta'

const TONE = { haqiqiy: 'green', muddati: 'pink', bekor: 'pink' } as const

/** A’zolik arizasidagi guvohnoma: holati, bosqichi, a’zoga yuboriladigan havola, bekor qilish */
export function GuvohnomaBlok({ id, g, isAdmin, say, copy }: { id: number; g: Guvohnoma; isAdmin: boolean; say: (t: string, bad?: boolean) => void; copy: (v: string) => void }) {
  const router = useRouter()
  const [daraja, setDaraja] = useState(g.daraja)
  const [sora, setSora] = useState(false)
  const [suratSora, setSuratSora] = useState(false)
  const [pending, start] = useTransition()

  const almashtir = (v: Guvohnoma['daraja']) => {
    if (v === daraja) return
    const oldingi = daraja
    setDaraja(v)
    start(async () => {
      const r = await setMemberLevel(id, v)
      if (!r.ok) setDaraja(oldingi)
      say(r.message, !r.ok)
      router.refresh()
    })
  }
  const suratRad = () =>
    start(async () => {
      const r = await suratniRadEt(id)
      say(r.message, !r.ok)
      setSuratSora(false)
      router.refresh()
    })
  const bekor = (v: boolean) =>
    start(async () => {
      const r = await setCertRevoked(id, v)
      say(r.message, !r.ok)
      setSora(false)
      router.refresh()
    })

  return (
    <div className="ix__block ix__guv">
      <h3>Guvohnoma</h3>
      <div className="ix__guv-bosh">
        {/* eslint-disable-next-line @next/next/no-img-element -- maxfiy fayl, faqat xodim sessiyasi bilan ochiladi */}
        {g.surat && <img src={g.surat} alt="A’zoning surati" width={84} height={112} />}
        <div>
          <b>{g.raqam}</b>
          <span className={`pill t-${TONE[g.holat]}`}>{HOLAT[g.holat].t}</span>
          {g.surat &&
            (suratSora ? (
              <p className="pub-confirm">
                Surat o‘chirilib, a’zodan yangisi so‘ralsinmi?
                <button type="button" className="btn btn-sm btn-red" disabled={pending} onClick={suratRad}>
                  Ha
                </button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setSuratSora(false)}>
                  Yo‘q
                </button>
              </p>
            ) : (
              <p>
                <button type="button" className="ix__del" onClick={() => setSuratSora(true)}>
                  Surat talabga mos emas
                </button>
              </p>
            ))}
          {!isAdmin && <p>A’zolik bosqichini administrator o‘zgartiradi.</p>}
        </div>
      </div>
      <Karta tur="azo" id={id} v={`${g.daraja}${g.surat ? '-s' : ''}`} bekor={g.bekor} />
      <div className="ix__status" role="radiogroup" aria-label="A’zolik bosqichi">
        {DARAJALAR.map((d) => (
          <button key={d.v} type="button" role="radio" aria-checked={daraja === d.v} className={daraja === d.v ? 'is-act t-brown' : undefined} disabled={pending || !isAdmin} onClick={() => almashtir(d.v)}>
            {daraja === d.v && <Icon name="check" size={14} />}
            {d.t}
          </button>
        ))}
      </div>
      <div className="ix__guv-amal">
        <a className="btn btn-ghost btn-sm" href={g.sahifa} target="_blank" rel="noopener noreferrer">
          <Icon name="ext" size={16} />
          Guvohnomani ochish
        </a>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => copy(`${window.location.origin}${g.sahifa}`)}>
          <Icon name="copy" size={16} />
          A’zo uchun havola
        </button>
        <a className="btn btn-ghost btn-sm" href={g.tekshiruv} target="_blank" rel="noopener noreferrer">
          <Icon name="ext" size={16} />
          Tekshiruv sahifasi
        </a>
        {g.bekor ? (
          <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => bekor(false)}>
            Guvohnomani tiklash
          </button>
        ) : sora ? (
          <span className="pub-confirm">
            Guvohnoma bekor qilinsinmi?
            <button type="button" className="btn btn-sm btn-red" disabled={pending} onClick={() => bekor(true)}>
              Ha, bekor qilish
            </button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setSora(false)}>
              Yo‘q
            </button>
          </span>
        ) : (
          <button type="button" className="ix__del" onClick={() => setSora(true)}>
            Bekor qilish
          </button>
        )}
      </div>
    </div>
  )
}
