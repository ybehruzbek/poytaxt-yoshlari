'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import type { Guvohnoma } from '@/lib/boshqaruv/inbox'
import { setCertRevoked, setMemberLevel, suratniRadEt, suratRuxsat } from '@/lib/boshqaruv/inbox-actions'
import { DARAJALAR, darajaNomi, HOLAT } from '@/lib/guvohnoma/daraja'

import { xato } from '../amal'
import { Icon } from '../Icon'
import { Karta } from './Karta'
import { TahrirBlok } from './TahrirBlok'

const TONE = { haqiqiy: 'green', muddati: 'pink', bekor: 'pink' } as const

/** A’zolik arizasidagi guvohnoma: holati, bosqichi, a’zoga yuboriladigan havola, bekor qilish */
export function GuvohnomaBlok({ id, g, isAdmin, say, copy }: { id: number; g: Guvohnoma; isAdmin: boolean; say: (t: string, bad?: boolean) => void; copy: (v: string) => void }) {
  const router = useRouter()
  const [daraja, setDaraja] = useState(g.daraja)
  const [sora, setSora] = useState(false)
  const [suratSora, setSuratSora] = useState(false)
  const [tahrir, setTahrir] = useState(false)
  const [pending, start] = useTransition()

  // bosqich tugmasi faqat tanlaydi va namunani ko‘rsatadi: a’zoga hech narsa ketmaydi, toki tasdiqlanmaguncha
  const yangi = daraja !== g.daraja
  const berish = () =>
    start(async () => {
      const r = await setMemberLevel(id, daraja).catch(xato)
      say(r.message, !r.ok)
      if (!r.ok) setDaraja(g.daraja)
      router.refresh()
    })
  const suratRad = () =>
    start(async () => {
      const r = await suratniRadEt(id, g.suratId ?? 0).catch(xato)
      say(r.message, !r.ok)
      setSuratSora(false)
      router.refresh()
    })
  const ruxsat = () =>
    start(async () => {
      const r = await suratRuxsat(id).catch(xato)
      say(r.message, !r.ok)
      router.refresh()
    })
  const bekor = (v: boolean, qayta = false) =>
    start(async () => {
      const r = await setCertRevoked(id, v, qayta).catch(xato)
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
          {g.suratYopiq && (
            <p>
              Surat yuklash cheklangan: talabga mos bo‘lmagan surat takroran qo‘yilgan.{' '}
              <button type="button" className="ix__del" disabled={pending} onClick={ruxsat}>
                Cheklovni olish
              </button>
            </p>
          )}
          {!isAdmin && <p>A’zolik bosqichini administrator o‘zgartiradi.</p>}
        </div>
      </div>
      <Karta tur="azo" id={id} v={`${daraja}${g.surat ? '-s' : ''}`} bekor={g.bekor} namuna={yangi ? daraja : undefined} />
      <div className="ix__status" role="radiogroup" aria-label="A’zolik bosqichi">
        {DARAJALAR.map((d) => (
          <button key={d.v} type="button" role="radio" aria-checked={daraja === d.v} className={daraja === d.v ? 'is-act t-brown' : undefined} disabled={pending || !isAdmin} onClick={() => setDaraja(d.v)}>
            {daraja === d.v && <Icon name="check" size={14} />}
            {d.t}
          </button>
        ))}
      </div>
      {yangi && (
        <div className="ix__tasdiq" role="status">
          <p>
            Yuqoridagi guvohnoma — “{darajaNomi(daraja)}” bosqichining namunasi. Bosqich hali berilmagan, a’zoga hech narsa yuborilmagan.
          </p>
          <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={berish}>
            <Icon name="check" size={16} />
            {pending ? 'Bajarilmoqda…' : 'Bosqichni berish va a’zoga yuborish'}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => setDaraja(g.daraja)}>
            Tanlovni qaytarish
          </button>
        </div>
      )}
      {tahrir && <TahrirBlok id={id} raqam={g.raqam} asl={g.malumot} ottlar={g.ottlar} say={say} yop={() => setTahrir(false)} />}
      <div className="ix__guv-amal">
        {!g.bekor && !tahrir && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setTahrir(true)}>
            <Icon name="pen" size={16} />
            Ma’lumotlarni tuzatish
          </button>
        )}
        {g.sahifa && (<>
        <a className="btn btn-ghost btn-sm" href={g.sahifa} target="_blank" rel="noopener noreferrer">
          <Icon name="ext" size={16} />
          Guvohnomani ochish
        </a>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => copy(`${window.location.origin}${g.sahifa}`)}>
          <Icon name="copy" size={16} />
          A’zo uchun havola
        </button>
        </>)}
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
            Guvohnoma bekor qilinib, a’zoning botidan ham olib tashlanadi. Yangisini olishi mumkinmi?
            <button type="button" className="btn btn-sm btn-primary" disabled={pending} onClick={() => bekor(true, true)}>
              Ha, qayta olsin
            </button>
            <button type="button" className="btn btn-sm btn-red" disabled={pending} onClick={() => bekor(true)}>
              Butunlay bekor qilish
            </button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setSora(false)}>
              Ortga
            </button>
          </span>
        ) : (
          <button type="button" className="ix__del" onClick={() => setSora(true)}>
            Guvohnomani bekor qilish
          </button>
        )}
      </div>
    </div>
  )
}
