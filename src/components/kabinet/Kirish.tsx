'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'

import { kabinetKim, kabinetKirish, kabinetParol } from '@/app/(frontend)/actions/kabinet'
import { TelegramTasdiq } from '@/components/telegram/TelegramTasdiq'
import { NET_ERR, safeCall } from '@/lib/net'
import { TIL_EVENT } from '@/lib/til/til'
import { useTayyor } from '@/lib/shakl'

/** Kabinetga kirish: Telegram (saytdagi kod yoki botdagi tugma), parol qo‘ygan odam uchun guvohnoma raqami va parol */
export function Kirish({ locale }: { locale: string }) {
  const router = useRouter()
  const [kalit, setKalit] = useState('')
  const [kim, setKim] = useState('')
  const [xabar, setXabar] = useState('')
  const [bot, setBot] = useState(true)
  const [urinish, setUrinish] = useState(0)
  const [pending, start] = useTransition()
  const [parolda, setParolda] = useState(false) // “Tekshirilmoqda…” faqat bosilgan tugmada chiqadi
  const tayyor = useTayyor()
  // botdagi tugma: kalit manzilning # qismida keladi, darhol manzildan olib tashlanadi va faqat “Kirish” bosilganda ishlatiladi
  useEffect(() => {
    const oqi = () => {
      const k = /^#kir=([\w-]{32})$/.exec(window.location.hash)?.[1]
      if (!k) return
      window.history.replaceState(null, '', window.location.pathname)
      setKim('')
      setXabar('')
      setKalit(k)
      void safeCall(() => kabinetKim(k), { ok: false, message: NET_ERR }).then((r) => {
        if (r.ok) return setKim(r.message)
        setKalit('')
        setXabar(r.message)
      })
    }
    oqi()
    window.addEventListener('hashchange', oqi)
    return () => window.removeEventListener('hashchange', oqi)
  }, [])
  const bajar = (f: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      setXabar('')
      const r = await safeCall(f, { ok: false, message: NET_ERR })
      if (r.ok) {
        window.dispatchEvent(new Event(TIL_EVENT)) // botda tanlangan til kirish bilan qo‘yiladi
        return router.refresh()
      }
      setXabar(r.message)
      setKalit('')
      setUrinish((n) => n + 1)
    })
  return (
    <div className="az-form kbn-kirish">
      {/* eslint-disable-next-line @next/next/no-img-element -- kichik logotip */}
      <img src="/img/logo-uz.png" alt="" height={76} className="kbn-logo" />
      <h2 className="az-form-title">Kabinetga kirish</h2>
      {kalit ? (
        <>
          <p role="status">
            {kim ? (
              <>
                Kabinet egasi: <b>{kim}</b>. Bu Siz bo‘lsangiz, davom eting.
              </>
            ) : (
              'Tekshirilmoqda…'
            )}
          </p>
          <button type="button" className="btn btn-primary" disabled={pending || !kim} onClick={() => bajar(() => kabinetKirish(kalit))}>
            {pending ? 'Ochilmoqda…' : 'Kabinetni ochish'}
          </button>
          <button type="button" className="btn btn-ghost" disabled={pending} onClick={() => setKalit('')}>
            Boshqa hisob bilan kirish
          </button>
        </>
      ) : (
        <>
          <p>A’zolar, volontyorlar va yetakchilar ariza bergan Telegram hisobi orqali kiradi. Telegram orqali kirishda parol so‘ralmaydi.</p>
          <TelegramTasdiq key={urinish} tugma="Telegram orqali kirish" izoh="Botda “Start” tugmasini bosing va kelgan 6 xonali kodni shu yerga yozing." onHolat={setBot} onTasdiq={(t) => { setParolda(false); bajar(() => kabinetKirish(t)) }} />
          {pending && !parolda && <p role="status">Kabinet ochilmoqda…</p>}
          {!bot && <p role="status">Telegram orqali kirish hozir ishlamayapti. Iltimos, birozdan keyin qayta urinib ko‘ring.</p>}
          <p className="kbn-yoki">yoki</p>
            <form
              method="post"
              className="kbn-parol"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                setParolda(true)
                bajar(() => kabinetParol(String(fd.get('login') ?? ''), String(fd.get('parol') ?? '')))
              }}
            >
              <label className="az-field">
                <span>Guvohnoma raqami</span>
                <input name="login" autoComplete="username" maxLength={20} placeholder="2026-00001" required />
              </label>
              <label className="az-field">
                <span>Parol</span>
                <input name="parol" type="password" autoComplete="current-password" maxLength={60} required />
              </label>
              <button type="submit" className="btn btn-primary" disabled={pending || !tayyor}>
                {pending && parolda ? 'Tekshirilmoqda…' : 'Parol bilan kirish'}
              </button>
              <p className="az-izoh">Parolni kabinetga birinchi marta kirgandan keyin “Sozlamalar” bo‘limida o‘zingiz qo‘yasiz.</p>
            </form>
        </>
      )}
      {xabar && (
        <p className="az-msg" role="alert">
          {xabar}
        </p>
      )}
      <p className="az-izoh">
        A’zolik uchun ariza berilmaganmi? <Link href={`/${locale}/boglanish/azo-bolish`}>A’zo bo‘lish</Link>
      </p>
    </div>
  )
}
