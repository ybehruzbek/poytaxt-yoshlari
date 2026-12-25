'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import type { Rahbar } from '@/lib/boshqaruv/inbox'
import { bekorQil, radEt, tasdiqla } from '@/lib/boshqaruv/officer-actions'
import { HOLAT } from '@/lib/guvohnoma/daraja'
import { vakolatOxiri } from '@/lib/guvohnoma/muddat'

import { Icon } from '../Icon'
import { Karta } from './Karta'

type P = { id: number; status: string; r: Rahbar; isAdmin: boolean; say: (t: string, bad?: boolean) => void; copy: (v: string) => void }

/** Yetakchi yoki koordinator arizasi: tasdiqlash (sana va muddat bilan), rad etish, berilgan guvohnomani bekor qilish */
export function RahbarBlok({ id, status, r, isAdmin, say, copy }: P) {
  const router = useRouter()
  const [sana, setSana] = useState(r.sana)
  const [muddat, setMuddat] = useState(r.muddat)
  const [sora, setSora] = useState(false)
  const [pending, start] = useTransition()
  const bajar = (f: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const x = await f().catch(() => ({ ok: false, message: 'Aloqa uzildi. Qayta urinib ko‘ring.' }))
      say(x.message, !x.ok)
      setSora(false)
      router.refresh()
    })
  const berilgan = status === 'qabul' && !!r.raqam
  const tasdiqSora = (savol: string, ha: string, f: () => Promise<{ ok: boolean; message: string }>) => (
    <span className="pub-confirm">
      {savol}
      <button type="button" className="btn btn-sm btn-red" disabled={pending} onClick={() => bajar(f)}>
        {ha}
      </button>
      <button type="button" className="btn btn-sm btn-ghost" onClick={() => setSora(false)}>
        Yo‘q
      </button>
    </span>
  )

  return (
    <div className="ix__block ix__guv">
      <h3>Guvohnoma</h3>
      <div className="ix__guv-bosh">
        {/* eslint-disable-next-line @next/next/no-img-element -- maxfiy fayl, faqat xodim sessiyasi bilan ochiladi */}
        {r.surat && <img src={r.surat} alt="Arizachining surati" width={84} height={112} />}
        <div>
          {berilgan && r.holat ? (
            <>
              <b>{r.raqam}</b>
              <span className={`pill t-${r.holat === 'haqiqiy' ? 'green' : 'pink'}`}>{HOLAT[r.holat].t}</span>
            </>
          ) : (
            <span className={`pill t-${status === 'rad' ? 'pink' : 'orange'}`}>{status === 'rad' ? 'Rad etilgan' : 'Berilmagan'}</span>
          )}
          {r.ogoh.map((o) => (
            <p key={o}>{o}</p>
          ))}
          {!isAdmin && <p>Guvohnomani administrator tasdiqlaydi va bekor qiladi.</p>}
        </div>
      </div>

      {berilgan && <Karta tur="rahbar" id={id} v={r.raqam!} bekor={r.bekor} />}

      {!berilgan && isAdmin && (
        <div className="ix__guv-sana">
          <label>
            {r.sanaNomi}
            <input
              type="date"
              value={sana}
              onChange={(e) => {
                setSana(e.target.value)
                if (e.target.value) setMuddat(vakolatOxiri(e.target.value))
              }}
            />
          </label>
          <label>
            Amal qilish muddati
            <input type="date" value={muddat} onChange={(e) => setMuddat(e.target.value)} />
          </label>
        </div>
      )}

      <div className="ix__guv-amal">
        {!berilgan && isAdmin && (
          <>
            <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={() => bajar(() => tasdiqla(id, sana, muddat))}>
              <Icon name="check" size={16} />
              {pending ? 'Bajarilmoqda…' : 'Tasdiqlash va guvohnoma berish'}
            </button>
            {status !== 'rad' &&
              (sora ? (
                tasdiqSora('Ariza rad etilsinmi?', 'Ha, rad etish', () => radEt(id))
              ) : (
                <button type="button" className="ix__del" onClick={() => setSora(true)}>
                  Rad etish
                </button>
              ))}
          </>
        )}
        {berilgan && (
          <>
            {r.sahifa && <><a className="btn btn-ghost btn-sm" href={r.sahifa} target="_blank" rel="noopener noreferrer">
              <Icon name="ext" size={16} />
              Guvohnomani ochish
            </a>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => copy(`${window.location.origin}${r.sahifa}`)}>
              <Icon name="copy" size={16} />
              Egasi uchun havola
            </button></>}
            <a className="btn btn-ghost btn-sm" href={r.tekshiruv} target="_blank" rel="noopener noreferrer">
              <Icon name="ext" size={16} />
              Tekshiruv sahifasi
            </a>
            {isAdmin &&
              (r.bekor ? (
                <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => bajar(() => bekorQil(id, false))}>
                  Guvohnomani tiklash
                </button>
              ) : sora ? (
                tasdiqSora('Guvohnoma bekor qilinsinmi?', 'Ha, bekor qilish', () => bekorQil(id, true))
              ) : (
                <button type="button" className="ix__del" onClick={() => setSora(true)}>
                  Bekor qilish
                </button>
              ))}
          </>
        )}
      </div>
    </div>
  )
}
