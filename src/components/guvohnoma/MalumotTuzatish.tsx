'use client'

import { buYil } from '@/lib/guvohnoma/muddat'
import { SanaUch } from '@/components/site/SanaUch'
import { useState, useTransition } from 'react'

import { malumotTuzat } from '@/app/(frontend)/actions/tuzatish'
import { IsmKorinishi } from '@/components/azolik/Client'
import { type Hudud, JoyMaydoni } from '@/components/azolik/Joy'
import { TelegramTasdiq } from '@/components/telegram/TelegramTasdiq'
import type { TahrirMalumot } from '@/lib/guvohnoma/tahrir-matn'
import { NET_ERR, safeCall } from '@/lib/net'
import { ismNamuna, OTA_IZOH } from '@/lib/ism'
import { type Jins, JINS } from '@/lib/shaxs'

/** `kabinet` — shaxsiy kabinetda: egasi hozirgina kirgan, Telegram qayta so‘ralmaydi. A’zo o‘zgarishni tasdiqqa yuboradi, u faqat Kengash tasdiqlagandan keyin kuchga kiradi */
export function MalumotTuzatish({ token, m, ottlar, kabinet }: { token: string; m: TahrirMalumot; ottlar: Hudud[]; kabinet?: boolean }) {
  const [tasdiq, setTasdiq] = useState(!kabinet)
  const [ochiq, setOchiq] = useState(false)
  const [joy, setJoy] = useState(false)
  const [fio, setFio] = useState([m.lastName, m.firstName, m.patronymic])
  const [jins, setJins] = useState(m.gender)
  const [xato, setXato] = useState('')
  const [tayyor, setTayyor] = useState('')
  const [pending, start] = useTransition()
  if (tayyor)
    return (
      <p className="az-korinish gv-tuzat" role="status">
        {tayyor}
      </p>
    )
  if (!ochiq)
    return (
      <button type="button" className="btn btn-ghost gv-almash" onClick={() => setOchiq(true)}>
        Ma’lumotni tuzatish
      </button>
    )
  const ism = (i: number, name: string, label: string) => (
    <label className="az-field">
      <span>{label}</span>
      <input name={name} required maxLength={50} placeholder={Object.values(ismNamuna((jins || null) as Jins | null))[i]} value={fio[i]} onChange={(e) => setFio(fio.map((x, k) => (k === i ? e.target.value : x)))} />
    </label>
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
          const r = await safeCall(() => malumotTuzat(token, fd), { ok: false, message: NET_ERR }, fd)
          if ('tasdiq' in r) setTasdiq(true) // kabinetga kirganiga 10 daqiqadan oshgan
          if (!r.ok) return setXato(r.message)
          setTayyor(r.message)
        })
      }}
    >
      <p className="az-form-title">Ma’lumotni tuzatish</p>
      <p className="az-izoh">Kerakli ma’lumotni to‘g‘rilab, tasdiqqa yuboring. O‘zgarish Kengash tasdiqlagandan keyin kuchga kiradi va yangilangan guvohnomangiz Telegramga keladi. Guvohnoma raqami saqlanadi.</p>
      {ism(0, 'lastName', 'Familiyasi')}
      <div className="az-row">
        {ism(1, 'firstName', 'Ismi')}
        {ism(2, 'patronymic', 'Otasining ismi')}
      </div>
      <p className="az-izoh">{OTA_IZOH}</p>
      <IsmKorinishi fio={fio} jins={(jins || null) as Jins | null} />
      <div className="az-row">
        <label className="az-field">
          <span>Tug‘ilgan sanasi</span>
          <SanaUch name="birthDate" qiymat={m.birthDate ?? ''} required yillar={[buYil() - 60, buYil() - 13]} />
        </label>
        <label className="az-field">
          <span>Jinsi</span>
          <select name="gender" value={jins} onChange={(e) => setJins(e.target.value)}>
            {!jins && <option value="">Tanlang</option>}
            {JINS.map((x) => (
              <option key={x.v} value={x.v}>
                {x.t}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="az-field">
        <span>Yangi elektron pochta</span>
        <input type="email" name="email" maxLength={160} placeholder="Almashtirmasangiz, bo‘sh qoldiring" />
      </label>
      <label className="az-check">
        <input type="checkbox" name="joyAlmash" checked={joy} onChange={(e) => setJoy(e.target.checked)} />
        <span>
          O‘qish yoki ish joyini almashtiraman. Hozirgisi: <b>{m.place}</b>
        </span>
      </label>
      {joy && <JoyMaydoni ottlar={ottlar} tozala={() => setXato('')} />}
      {tasdiq && <TelegramTasdiq majburiy izoh="Ma’lumotni faqat guvohnoma egasi tuzatishi uchun Telegram hisobingiz tasdiqlanadi." />}
      {xato && (
        <p className="az-msg" role="alert">
          {xato}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? 'Yuborilmoqda…' : 'Tasdiqqa yuborish'}
        <span className="ic">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </span>
      </button>
    </form>
  )
}
