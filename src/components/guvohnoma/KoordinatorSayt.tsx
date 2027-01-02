'use client'

import { useState, useTransition } from 'react'

import { koordinatorSayt } from '@/app/(frontend)/actions/koordinator-sayt'
import { TelegramTasdiq } from '@/components/telegram/TelegramTasdiq'
import { KURSLAR, YONALISHLAR } from '@/lib/guvohnoma/kengash-nomi'
import { FAKULTET_MAX } from '@/lib/guvohnoma/lavozim'
import { NET_ERR, safeCall } from '@/lib/net'

/** Har bir koordinator saytdagi yoshlar kengashi sahifasida ko‘rinadi: ruxsat so‘ralmaydi. Eski arizada yo‘q ma’lumot shu yerda to‘ldiriladi */
export function KoordinatorSayt({ token, yonalish, fakultet, talim, kurs }: { token: string; yonalish: boolean; fakultet: boolean; talim: boolean; kurs: boolean }) {
  const [ochiq, setOchiq] = useState(false)
  const [yon, setYon] = useState('')
  const [xato, setXato] = useState('')
  const [pending, start] = useTransition()
  if (!ochiq)
    return (
      <>
        <p>Guvohnoma berilgach, ismingiz, suratingiz, faoliyat turingiz, kursingiz va ta’lim yo‘nalishingiz oliy ta’lim tashkilotingizning yoshlar kengashi sahifasida ko‘rsatiladi.</p>
        {(yonalish || fakultet || talim || kurs) && (
          <button type="button" className="btn btn-primary gv-almash" onClick={() => setOchiq(true)}>
            Ma’lumotni to‘ldirish
          </button>
        )}
      </>
    )
  return (
    <form
      method="post"
      className="az-form is-uzun gv-surat"
      noValidate
      onChange={() => setXato('')}
      onSubmit={(e) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        start(async () => {
          const r = await safeCall(() => koordinatorSayt(token, fd), { ok: false, message: NET_ERR }, fd)
          if (r.ok) window.location.reload()
          else setXato(r.message)
        })
      }}
    >
          {yonalish && (
            <label className="az-field">
              <span>Yo‘nalishi</span>
              <select name="direction" value={yon} onChange={(e) => setYon(e.target.value)}>
                <option value="" disabled>
                  Tanlang
                </option>
                {YONALISHLAR.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
                <option value="boshqa">Boshqa yo‘nalish</option>
              </select>
            </label>
          )}
          {yonalish && yon === 'boshqa' && (
            <label className="az-field">
              <span>Yo‘nalish nomi</span>
              <input name="directionOther" maxLength={FAKULTET_MAX} placeholder="Ekologiya va yashil hudud" />
            </label>
          )}
          {fakultet && (
            <label className="az-field">
              <span>Fakulteti</span>
              <input name="faculty" maxLength={FAKULTET_MAX} placeholder="Menejment" />
            </label>
          )}
          {talim && (
            <label className="az-field">
              <span>Ta’lim yo‘nalishi</span>
              <input name="major" maxLength={100} placeholder="Menejment" />
            </label>
          )}
          {kurs && <label className="az-field">
            <span>Kursi</span>
            <select name="course" defaultValue="">
              <option value="" disabled>
                Tanlang
              </option>
              {KURSLAR.map((g) => (
                <optgroup key={g.t} label={g.t}>
                  {g.l.map((k) => (
                    <option key={k} value={k}>
                      {k.replace(' talabasi', '')}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>}
      <TelegramTasdiq majburiy izoh="Ariza bergan Telegram hisobingizni tasdiqlang." />
      {xato && (
        <p className="az-msg" role="alert">
          {xato}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? 'Saqlanmoqda…' : 'Saqlash'}
      </button>
    </form>
  )
}
