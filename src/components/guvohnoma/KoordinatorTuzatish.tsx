'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { koordinatorTuzatSora } from '@/app/(frontend)/actions/koordinator-tuzatish'
import { KURSLAR, YONALISHLAR } from '@/lib/guvohnoma/kengash-nomi'
import { FAKULTET_MAX } from '@/lib/guvohnoma/lavozim'
import { NET_ERR, safeCall } from '@/lib/net'

export type KoordinatorM = { id: number; post: string; lastName: string; firstName: string; patronymic: string; direction: string; faculty: string; course: string; major: string }

/** Koordinator guvohnomasidagi o‘z ma’lumotini to‘g‘rilaydi: yetakchi (u bo‘lmasa, Kengash) tasdiqlagach kuchga kiradi */
export function KoordinatorTuzatish({ m, fakultetlar, kutmoqda }: { m: KoordinatorM; fakultetlar: string[]; /** ko‘rib chiqilayotgan so‘rov */ kutmoqda: string }) {
  const router = useRouter()
  const [ochiq, setOchiq] = useState(false)
  const [fakYoz, setFakYoz] = useState(false)
  const [yonYoz, setYonYoz] = useState(false)
  const [x, setX] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, start] = useTransition()
  if (x?.ok) return <p className="az-korinish gv-tuzat" role="status">{x.message}</p>
  if (!ochiq)
    return (
      <>
        {kutmoqda && <p className="az-korinish gv-tuzat">{kutmoqda}</p>}
        <button type="button" className="btn btn-ghost gv-almash" onClick={() => setOchiq(true)}>{kutmoqda ? 'So‘rovni o‘zgartirish' : 'Koordinator ma’lumotini to‘g‘rilash'}</button>
      </>
    )
  const qator = (name: keyof KoordinatorM, t: string, max: number, majburiy = true) => (
    <label className="az-field">
      <span>{t}</span>
      <input name={name} defaultValue={m[name]} maxLength={max} required={majburiy} />
    </label>
  )
  return (
    <form
      method="post"
      className="az-form is-uzun gv-surat"
      noValidate
      onChange={() => setX(null)}
      onSubmit={(e) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        start(async () => {
          const r = await safeCall(() => koordinatorTuzatSora(m.id, fd), { ok: false, message: NET_ERR }, fd)
          setX(r)
          if (r.ok) router.refresh()
        })
      }}
    >
      <p className="az-form-title">Koordinator ma’lumotini to‘g‘rilash</p>
      <p className="az-izoh">Kerakli joyini to‘g‘rilab, yuboring. Yoshlar yetakchingiz tasdiqlagach, yangilangan guvohnomangiz Telegramga keladi. Guvohnoma raqami o‘zgarmaydi.</p>
      {m.post !== 'yonalish' && (
        <div className="az-field">
          <label>
            <span>Fakulteti</span>
            {fakYoz || !fakultetlar.length ? (
              <input name="faculty" defaultValue={m.faculty} maxLength={FAKULTET_MAX} required />
            ) : (
              <select name="faculty" defaultValue={m.faculty}>{[...new Set([m.faculty, ...fakultetlar])].filter(Boolean).map((f) => <option key={f}>{f}</option>)}</select>
            )}
          </label>
          <small>Fakultet nomini dekanatda qanday atalsa, shunday to‘liq yozing. Kafedra nomi yozilmaydi.</small>
          {fakultetlar.length > 0 && <button type="button" className="kbn-kich" onClick={() => setFakYoz(!fakYoz)}>{fakYoz ? 'Ro‘yxatdan tanlash' : 'Ro‘yxatda yo‘q, o‘zim yozaman'}</button>}
        </div>
      )}
      {m.post !== 'yonalish' && fakYoz && <label className="az-check"><input type="checkbox" name="facultyAniq" /><span>Bu nom ro‘yxatda yo‘q, boshqa fakultet</span></label>}
      {m.post !== 'fakultet' && (
        <div className="az-field">
          <label>
            <span>Faoliyat yo‘nalishi</span>
            {yonYoz ? (
              <input name="direction" defaultValue={m.direction} maxLength={FAKULTET_MAX} required />
            ) : (
              <select name="direction" defaultValue={m.direction}>{[...new Set([m.direction, ...YONALISHLAR])].filter(Boolean).map((f) => <option key={f}>{f}</option>)}</select>
            )}
          </label>
          <button type="button" className="kbn-kich" onClick={() => setYonYoz(!yonYoz)}>{yonYoz ? 'Ro‘yxatdan tanlash' : 'Ro‘yxatda yo‘q, o‘zim yozaman'}</button>
        </div>
      )}
      {qator('major', 'Ta’lim yo‘nalishi', 100)}
      <label className="az-field">
        <span>Kursi</span>
        <select name="course" defaultValue={m.course}>
          {!m.course && <option value="">Tanlang</option>}
          {m.course && !KURSLAR.some((g) => g.l.includes(m.course)) && <option>{m.course}</option>}
          {KURSLAR.map((g) => <optgroup key={g.t} label={g.t}>{g.l.map((k) => <option key={k}>{k}</option>)}</optgroup>)}
        </select>
      </label>
      {qator('lastName', 'Familiyasi', 50)}
      <div className="az-row">
        {qator('firstName', 'Ismi', 50)}
        {qator('patronymic', 'Otasining ismi', 60, false)}
      </div>
      {x && <p className="az-msg" role="alert">{x.message}</p>}
      <div className="kbn-tugmalar">
        <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? 'Yuborilmoqda…' : 'Tasdiqqa yuborish'}</button>
        <button type="button" className="btn btn-ghost" onClick={() => (setX(null), setOchiq(false))}>Bekor qilish</button>
      </div>
    </form>
  )
}
