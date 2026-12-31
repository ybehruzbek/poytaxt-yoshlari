'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import type { IqtidorSorov } from '@/lib/boshqaruv/anketa'
import { anketaYoq, iqtidorSoni, iqtidorXabar } from '@/lib/boshqaruv/anketa-actions'

import { xato } from '../amal'
import { xabar } from '../Xabar'

/** Anketa yig‘ishni yoqish: rozilik matni tasdiqlanmaguncha o‘chiq turadi */
export function Yoqish({ on }: { on: boolean }) {
  const router = useRouter()
  const [sora, setSora] = useState(false)
  const [pending, start] = useTransition()
  const bajar = () =>
    start(async () => {
      const r = await anketaYoq(!on).catch(xato)
      xabar(r.message, !r.ok)
      setSora(false)
      router.refresh()
    })
  return (
    <section className={on ? 'card an__yoq' : 'card an__yoq is-off'}>
      <p>
        <b>{on ? 'Anketa yig‘ish yoqilgan' : 'Anketa yig‘ish hali yoqilmagan'}</b>
        {on ? 'Yuqori bosqichga ariza ma’qullansa, a’zoga anketa yuboriladi. Bosqich anketa to‘lgandan keyin beriladi.' : 'Yoqilmaguncha bosqich avvalgidek darhol beriladi va hech kimdan ma’lumot so‘ralmaydi. Rozilik matnini yurist ko‘rib chiqqach yoqing.'}
      </p>
      {sora ? (
        <span>
          <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={bajar}>
            {on ? 'Ha, to‘xtatilsin' : 'Ha, yoqilsin'}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSora(false)}>
            Bekor qilish
          </button>
        </span>
      ) : (
        <button type="button" className={on ? 'btn btn-ghost btn-sm' : 'btn btn-primary btn-sm'} onClick={() => setSora(true)}>
          {on ? 'To‘xtatish' : 'Yoqish'}
        </button>
      )}
    </section>
  )
}

/** Saralangan a’zolarga xabar: avval nechta odamga borishi ko‘rsatiladi */
export function KopXabar({ s }: { s: IqtidorSorov }) {
  const [soni, setSoni] = useState<number | null>(null)
  const [matn, setMatn] = useState('')
  const [pending, start] = useTransition()
  if (soni === null)
    return (
      <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => start(async () => setSoni(await iqtidorSoni(s).catch(() => 0)))}>
        Hammasiga xabar
      </button>
    )
  return (
    <div className="card an__xabar">
      <label>
        Xabar matni: {soni} kishiga Telegram orqali boradi
        <textarea className="inp" rows={4} maxLength={2000} value={matn} onChange={(e) => setMatn(e.target.value)} placeholder="Tadbir, trening yoki loyihaga taklif" />
      </label>
      <button
        type="button"
        className="btn btn-primary btn-sm"
        disabled={pending || !soni || matn.trim().length < 10}
        onClick={() =>
          start(async () => {
            const r = await iqtidorXabar(s, matn, soni).catch(xato)
            xabar(r.message, !r.ok)
            if (r.ok) {
              setMatn('')
              setSoni(null)
            } else setSoni(await iqtidorSoni(s).catch(() => soni))
          })
        }
      >
        {pending ? 'Yuborilmoqda…' : `${soni} kishiga yuborish`}
      </button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSoni(null)}>
        Bekor qilish
      </button>
    </div>
  )
}
