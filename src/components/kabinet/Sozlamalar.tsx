'use client'

import { qoralamaOchir } from '@/components/tuzilma/qoralama'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { kabinetChiqish, kabinetHavola, kabinetParolQoy } from '@/app/(frontend)/actions/kabinet'
import { TilTanlov } from '@/components/site/TilTanlov'
import { NET_ERR, safeCall } from '@/lib/net'

/** Parol (ixtiyoriy) va chiqish. `yangi` — oxirgi 10 daqiqada kirilgan: joriy parol so‘ralmaydi */
export function Sozlamalar({ bor, yangi, login, telegram }: { bor: boolean; yangi: boolean; login: string; telegram: string }) {
  const router = useRouter()
  const [xabar, setXabar] = useState<{ ok: boolean; message: string } | null>(null)
  const [havolaXabari, setHavolaXabari] = useState<{ ok: boolean; message: string } | null>(null)
  const [korinsin, setKorinsin] = useState(false)
  const [pending, start] = useTransition()
  const chiq = (hamma: boolean) =>
    start(async () => {
      qoralamaOchir()
      await safeCall(() => kabinetChiqish(hamma), undefined)
      router.refresh()
    })
  const tur = korinsin ? 'text' : 'password'
  return (
    <>
      <section className="kbn-k">
        <h3>Til</h3>
        <p>Kabinet va bot tanlangan tilda ishlaydi.</p>
        <TilTanlov />
      </section>
      <section className="kbn-k">
        <h3>Telegram orqali kirish</h3>
        <p>
          Kabinet <b>{telegram}</b> hisobiga bog‘langan. Botda /kabinet buyrug‘ini yuborsangiz, kirish tugmasi keladi.
        </p>
      </section>
      {login && (
        <form
          method="post"
          className="kbn-k az-form kbn-shakl"
          onSubmit={(e) => {
            e.preventDefault()
            const f = e.currentTarget
            const fd = new FormData(f)
            start(async () => {
              const r = await safeCall(() => kabinetParolQoy(String(fd.get('yangi') ?? ''), String(fd.get('joriy') ?? '')), { ok: false, message: NET_ERR })
              setXabar(r)
              if (r.ok) {
                f.reset()
                router.refresh()
              }
            })
          }}
        >
          <h3>{bor ? 'Parolni almashtirish' : 'Parol qo‘yish (ixtiyoriy)'}</h3>
          <p>
            Telegram yoningizda bo‘lmaganda guvohnoma raqami (<span className="gv-nb">{login}</span>) va parol bilan kirasiz.
          </p>
          <input type="text" name="username" value={login} readOnly hidden autoComplete="username" />
          {bor && !yangi && (
            <label className="az-field">
              <span>Joriy parol</span>
              <input name="joriy" type={tur} autoComplete="current-password" maxLength={60} required />
            </label>
          )}
          <label className="az-field">
            <span>Yangi parol</span>
            <input name="yangi" type={tur} autoComplete="new-password" minLength={8} maxLength={40} required />
          </label>
          <label className="az-check">
            <input type="checkbox" checked={korinsin} onChange={(e) => setKorinsin(e.target.checked)} />
            <span>Parolni ko‘rsatish</span>
          </label>
          {xabar && (
            <p className={xabar.ok ? 'az-korinish' : 'az-msg'} role={xabar.ok ? 'status' : 'alert'}>
              {xabar.message}
            </p>
          )}
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? 'Saqlanmoqda…' : 'Parolni saqlash'}
          </button>
        </form>
      )}
      {login && (
        <section className="kbn-k">
          <h3>Guvohnoma havolasi</h3>
          <p>Shaxsiy havolangiz boshqalarga tushib qolgan bo‘lsa, uni almashtiring. Guvohnoma raqami va QR kodi o‘zgarmaydi.</p>
          {havolaXabari && (
            <p className={havolaXabari.ok ? 'az-korinish' : 'az-msg'} role={havolaXabari.ok ? 'status' : 'alert'}>
              {havolaXabari.message}
            </p>
          )}
          <button
            type="button"
            className="kbn-kich"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await safeCall(kabinetHavola, { ok: false, message: NET_ERR })
                setHavolaXabari(r)
                if (r.ok) router.refresh()
              })
            }
          >
            Havolani almashtirish
          </button>
        </section>
      )}
      <section className="kbn-k">
        <h3>Chiqish</h3>
        <div className="kbn-nlar">
          <button type="button" className="kbn-kich" disabled={pending} onClick={() => chiq(false)}>
            Shu qurilmadan chiqish
          </button>
          <button type="button" className="kbn-kich" disabled={pending} onClick={() => chiq(true)}>
            Hamma qurilmalardan chiqish
          </button>
        </div>
      </section>
    </>
  )
}
