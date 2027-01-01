'use client'

import { useState, useTransition } from 'react'

import { koordinatorSayt } from '@/app/(frontend)/actions/koordinator-sayt'
import { TelegramTasdiq } from '@/components/telegram/TelegramTasdiq'
import { KURSLAR, YONALISHLAR } from '@/lib/guvohnoma/kengash-nomi'
import { FAKULTET_MAX } from '@/lib/guvohnoma/lavozim'
import { NET_ERR, safeCall } from '@/lib/net'

/** Koordinator saytdagi tuzilmada ko‘rinishga rozilik beradi yoki uni qaytarib oladi; eski arizada yo‘q ma’lumot shu yerda to‘ldiriladi */
export function KoordinatorSayt({ token, yoqilgan, yonalish, fakultet, talim, kurs }: { token: string; yoqilgan: boolean; yonalish: boolean; fakultet: boolean; talim: boolean; kurs: boolean }) {
  const [ochiq, setOchiq] = useState(false)
  const [yon, setYon] = useState('')
  const [xato, setXato] = useState('')
  const [pending, start] = useTransition()
  if (!ochiq)
    return (
      <>
        <p>{yoqilgan ? 'Guvohnoma berilgach, ismingiz, suratingiz, faoliyat turingiz, kursingiz va ta’lim yo‘nalishingiz oliy ta’lim tashkilotingizning yoshlar kengashi sahifasida ko‘rsatiladi.' : 'Oliy ta’lim tashkilotingizning yoshlar kengashi sahifasida ko‘rinish uchun ma’lumotingizni to‘ldirib, rozilik bering.'}</p>
        <button type="button" className={yoqilgan ? 'btn btn-ghost gv-almash' : 'btn btn-primary gv-almash'} onClick={() => setOchiq(true)}>
          {yoqilgan ? 'Sahifadan olish' : 'Ma’lumotni to‘ldirish'}
        </button>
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
      {yoqilgan ? (
        <>
          <input type="hidden" name="amal" value="olib" />
          <p>Ma’lumotlaringiz saytdagi sahifadan olinadi. Guvohnomangiz o‘z kuchida qoladi.</p>
        </>
      ) : (
        <>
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
          <label className="az-check">
            <input type="checkbox" name="consent" />
            <span>Ismim, suratim, faoliyat turim, kursim va ta’lim yo‘nalishim saytdagi yoshlar kengashi sahifasida ko‘rsatilishiga roziman.</span>
          </label>
        </>
      )}
      <TelegramTasdiq majburiy izoh="Ariza bergan Telegram hisobingizni tasdiqlang." />
      {xato && (
        <p className="az-msg" role="alert">
          {xato}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? 'Saqlanmoqda…' : yoqilgan ? 'Sahifadan olish' : 'Saqlash'}
      </button>
    </form>
  )
}
