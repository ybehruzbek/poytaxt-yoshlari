'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { joySoraToxta, joySoraYoq, sanaSoraToxta, sanaSoraYoq, tugilganQaytaYubor, tugilganSina, tugilganToxta, tugilganYoq } from '@/lib/boshqaruv/tugilgan-actions'

import { xato } from './amal'
import './tabriknoma.css'

/** Har kungi tug‘ilgan kun tabrigini yoqish, to‘xtatish va o‘zida ko‘rish */
export function TugilganKun({ yoqilgan, kim, navbatda, yetmagan, vaqt, telegram }: { yoqilgan: boolean; kim: string; navbatda: number; yetmagan: number; /** “9:00 dan 21:00 gacha” */ vaqt: string; telegram: boolean }) {
  const router = useRouter()
  const [xabar, setXabar] = useState<{ t: string; ok: boolean } | null>(null)
  const [sora, setSora] = useState(false)
  const [pending, start] = useTransition()
  const bajar = (f: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const r = await f().catch(xato)
      setXabar({ t: r.message, ok: r.ok })
      setSora(false)
      router.refresh()
    })
  return (
    <section className="card xg__k">
      <div className="xg__bosh">
        <div>
          <h2>{yoqilgan ? 'Har kuni o‘zi yuborilmoqda' : 'Yuborish hali yoqilmagan'}</h2>
          <p>{yoqilgan ? `Tug‘ilgan kuni bo‘lganlarga tabriknoma har kuni soat ${vaqt} o‘zi boradi.` : `Yoqilgach, tug‘ilgan kuni bo‘lganlarga tabriknoma har kuni soat ${vaqt} o‘zi boradi.`}</p>
          {yoqilgan && kim && <p className="tbk__k">Yoqqan: {kim}</p>}
          {sora && <p>{navbatda ? `Hozir navbatda ${navbatda} kishi bor, ularga darhol yuboriladi. ` : ''}Keyin har kuni o‘zi davom etadi. Yoqilsinmi?</p>}
        </div>
        <div className="xg__amal">
          {sora ? (
            <>
              <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={() => bajar(tugilganYoq)}>{pending ? 'Bajarilmoqda…' : 'Ha, yoqilsin'}</button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => setSora(false)}>Bekor qilish</button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-ghost btn-sm" disabled={pending || !telegram} onClick={() => bajar(tugilganSina)}>{pending ? 'Bajarilmoqda…' : 'O‘zimga yuborish'}</button>
              {yetmagan > 0 && yoqilgan && <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => bajar(tugilganQaytaYubor)}>Yetmaganlarga qayta yuborish</button>}
              {yoqilgan ? (
                <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => bajar(tugilganToxta)}>To‘xtatish</button>
              ) : (
                <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={() => setSora(true)}>Yoqish</button>
              )}
            </>
          )}
        </div>
      </div>
      {!telegram && <p>Namunani ko‘rish uchun avval “Hisobim” bo‘limida Telegram hisobingizni bog‘lang.</p>}
      {xabar && <p role="status" className={`tbk__x ${xabar.ok ? 'xg__ok' : 'xg__xato'}`}>{xabar.t}</p>}
    </section>
  )
}

/** Yetishmagan ma’lumotni botda so‘rash: yetakchi va koordinatorlardan yoki (`hamma`) a’zo va volontyorlardan */
export function SanaSorovi({ yoqilgan, soralmagan, hamma }: { yoqilgan: boolean; soralmagan: number; hamma?: boolean }) {
  const router = useRouter()
  const [xabar, setXabar] = useState<{ t: string; ok: boolean } | null>(null)
  const [sora, setSora] = useState(false)
  const [pending, start] = useTransition()
  const bajar = (f: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const r = await f().catch(xato)
      setXabar({ t: r.message, ok: r.ok })
      setSora(false)
      router.refresh()
    })
  return (
    <>
      {sora && hamma && <p>{soralmagan} kishidan botda tug‘ilgan joyi, sanasi yo‘qlardan sanasi ham so‘raladi. Javob bermaganga 3 kundan keyin bir marta eslatiladi. Boshlansinmi?</p>}
      {sora && !hamma && <p>{soralmagan} kishidan botda tug‘ilgan sanasi, joyi va surati bo‘lmasa, surati so‘raladi. Sana va joyni kiritganga a’zolik guvohnomasi o‘zi beriladi. To‘ldirmaganlarga har 3 kunda, 3 martagacha eslatiladi. Boshlansinmi?</p>}
      <div className="xg__amal">
        {yoqilgan ? (
          <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => bajar(hamma ? joySoraToxta : sanaSoraToxta)}>So‘rovni to‘xtatish</button>
        ) : sora ? (
          <>
            <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={() => bajar(hamma ? joySoraYoq : sanaSoraYoq)}>{pending ? 'Bajarilmoqda…' : 'Ha, so‘ralsin'}</button>
            <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => setSora(false)}>Bekor qilish</button>
          </>
        ) : (
          <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={() => setSora(true)}>Botda so‘rash</button>
        )}
      </div>
      {xabar && <p role="status" className={`tbk__x ${xabar.ok ? 'xg__ok' : 'xg__xato'}`}>{xabar.t}</p>}
    </>
  )
}
