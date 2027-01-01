'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { ikkiOchir, ikkiYoq } from '@/lib/boshqaruv/ikki-actions'
import { safeCall } from '@/lib/net'

const XATO = { ok: false, message: 'Aloqa uzildi. Qayta urinib ko‘ring.' }
type Natija = { ok: boolean; message: string; kodlar?: string[] }

/** “Hisobim”: paroldan keyin Telegramga keladigan kod bilan kirish. Yoqilganda zaxira kodlar bir marta ko‘rsatiladi */
export function IkkiBosqich({ yoqilgan, zaxira, telegram, telegramda }: { yoqilgan: boolean; zaxira: number; telegram: boolean; telegramda: boolean }) {
  const router = useRouter()
  const [amal, setAmal] = useState<'yoq' | 'ochir' | null>(null)
  const [r, setR] = useState<Natija | null>(null)
  const [nusxa, setNusxa] = useState('')
  const [pending, start] = useTransition()
  const tanla = (a: typeof amal) => {
    setAmal(a)
    setR(null)
    setNusxa('')
  }
  const kodlar = r?.kodlar

  return (
    <section className="card tgp">
      <h2 className="acct__h">Ikki bosqichli kirish</h2>
      {yoqilgan ? (
        <p>
          <b>Yoqilgan.</b> Parol bilan kirganda Telegramingizga kod keladi. Qolgan zaxira kodlar soni: {zaxira}.
        </p>
      ) : (
        <p>Yoqilsa, parolni bilgan begona odam ham panelga kira olmaydi: paroldan keyin Telegramingizga kelgan kod so‘raladi. Bu hisobdan boshqa xodim ham foydalansa, avval unga alohida hisob oching: kod faqat Sizning Telegramingizga boradi.</p>
      )}
      {kodlar && (
        <div className="zaxira" role="status">
          <p>
            <b>Zaxira kodlaringizni hozir saqlab oling, ular qayta ko‘rsatilmaydi.</b> Telegram ochilmasa, har biri bilan bir marta kirish mumkin.
          </p>
          <ul>
            {kodlar.map((k) => (
              <li key={k}>{k}</li>
            ))}
          </ul>
          <div className="tgp__t">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() =>
                navigator.clipboard.writeText(kodlar.join('\n')).then(
                  () => setNusxa('Kodlar nusxalandi'),
                  () => setNusxa('Nusxalab bo‘lmadi. Kodlarni yozib oling'),
                )
              }
            >
              Nusxalash
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => tanla(null)}>
              Saqlab oldim
            </button>
            <span role="status">{nusxa}</span>
          </div>
        </div>
      )}
      {telegramda ? (
        <p>Bu sozlamani o‘zgartirish uchun panelga brauzerda parol bilan kiring.</p>
      ) : !telegram ? (
        <p>Avval yuqorida Telegram hisobingizni bog‘lang.</p>
      ) : kodlar ? null : amal ? (
        <form
          method="post"
          onSubmit={(e) => {
            e.preventDefault()
            const parol = String(new FormData(e.currentTarget).get('parol') ?? '')
            start(async () => {
              const x: Natija = await safeCall(() => (amal === 'yoq' ? ikkiYoq(parol) : ikkiOchir(parol)), XATO)
              setR(x)
              if (x.ok) {
                setAmal(null)
                router.refresh()
              }
            })
          }}
        >
          {amal === 'yoq' && yoqilgan && <p>Eski zaxira kodlar va eslab qolingan qurilmalar bekor bo‘ladi.</p>}
          <div className="f">
            <label className="lbl" htmlFor="ikki-parol">
              Paneldagi joriy parolingiz
            </label>
            <input className="inp" id="ikki-parol" name="parol" type="password" autoComplete="current-password" maxLength={200} required autoFocus />
          </div>
          <div className="tgp__t">
            <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
              {pending ? 'Bajarilmoqda…' : amal === 'ochir' ? 'O‘chirish' : yoqilgan ? 'Yangi kodlar olish' : 'Yoqish'}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => tanla(null)}>
              Bekor qilish
            </button>
          </div>
        </form>
      ) : (
        <div className="tgp__t">
          {yoqilgan ? (
            <>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => tanla('yoq')}>
                Yangi zaxira kodlar
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => tanla('ochir')}>
                O‘chirish
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => tanla('yoq')}>
              Yoqish
            </button>
          )}
        </div>
      )}
      {r && !kodlar && (
        <p className={r.ok ? 'tgp__ok' : 'err'} role={r.ok ? 'status' : 'alert'}>
          {r.message}
        </p>
      )}
    </section>
  )
}
