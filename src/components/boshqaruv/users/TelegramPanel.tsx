'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { TelegramTasdiq } from '@/components/telegram/TelegramTasdiq'
import { telegramBogla, telegramUz, telegramXabar } from '@/lib/boshqaruv/telegram-actions'
import { safeCall } from '@/lib/net'

const XATO = { ok: false, message: 'Aloqa uzildi. Qayta urinib ko‘ring.' }

/** “Hisobim”: panelni Telegram bot ichida ochish uchun hisobni bog‘lash va uzish */
export function TelegramPanel({ nom, xabar, telegramda, ikki }: { nom: string | null; xabar: boolean; telegramda: boolean; ikki: boolean }) {
  const router = useRouter()
  const [token, setToken] = useState('')
  const [n, setN] = useState(0)
  const [r, setR] = useState<{ ok: boolean; message: string } | null>(null)
  const [sora, setSora] = useState(false)
  const [uzParol, setUzParol] = useState('')
  const [pending, start] = useTransition()
  const bajar = (f: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const x = await safeCall(f, XATO)
      setR(x)
      setSora(false)
      setUzParol('')
      if (x.ok) router.refresh()
      if (!x.ok && /qaytadan/i.test(x.message)) {
        setToken('')
        setN((k) => k + 1)
      }
    })
  return (
    <section className="card tgp">
      <h2 className="acct__h">Panel Telegram botda</h2>
      {nom ? (
        <>
          <p>
            Bog‘langan hisob: <b>{nom}</b>. Botda “Panel” tugmasi yoki /panel buyrug‘i panelni parolsiz ochadi. Telefoningiz yo‘qolsa, shu yerda darhol uzing: ikki bosqichli kirish ham o‘chadi.
          </p>
          <label className="tgp__x">
            <input type="checkbox" checked={xabar} disabled={pending} onChange={(e) => bajar(() => telegramXabar(e.target.checked))} />
            <span>Kutayotgan ishlar haqida shaxsiy xabar yuborilsin. Vaqti va bo‘limlari botdagi “Sozlamalar”da tanlanadi</span>
          </label>
          {sora && ikki && !telegramda && (
            <div className="f">
              <label className="lbl" htmlFor="tgp-uz-parol">
                Paneldagi joriy parolingiz
              </label>
              <input className="inp" id="tgp-uz-parol" type="password" autoComplete="current-password" maxLength={200} value={uzParol} onChange={(e) => setUzParol(e.target.value)} />
            </div>
          )}
          <div className="tgp__t">
            {sora ? (
              <>
                <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={() => bajar(() => telegramUz(undefined, uzParol))}>
                  Ha, uzilsin
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSora(false)}>
                  Bekor qilish
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSora(true)}>
                Telegramni uzish
              </button>
            )}
          </div>
        </>
      ) : telegramda ? (
        <p>Hisobni bog‘lash uchun panelga brauzerda parol bilan kiring.</p>
      ) : (
        <form
          method="post"
          onSubmit={(e) => {
            e.preventDefault()
            const parol = String(new FormData(e.currentTarget).get('parol') ?? '')
            bajar(() => telegramBogla(token, parol))
          }}
        >
          <p>Hisobingizni bog‘lasangiz, panel botning ichida parolsiz ochiladi, arizalarni botning o‘zida ko‘rib chiqasiz va kutayotgan ishlar haqida eslatma keladi. Faqat Sizning Telegram hisobingizda ishlaydi.</p>
          <TelegramTasdiq key={n} izoh="Botda “Start” tugmasini bosing va kelgan 6 xonali kodni shu yerga yozing." onTasdiq={setToken} />
          {token && (
            <>
              <div className="f">
                <label className="lbl" htmlFor="tgp-parol">
                  Paneldagi joriy parolingiz
                </label>
                <input className="inp" id="tgp-parol" name="parol" type="password" autoComplete="current-password" maxLength={200} required />
              </div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
                {pending ? 'Bog‘lanmoqda…' : 'Hisobni bog‘lash'}
              </button>
            </>
          )}
        </form>
      )}
      {r && (
        <p className={r.ok ? 'tgp__ok' : 'err'} role={r.ok ? 'status' : 'alert'}>
          {r.message}
        </p>
      )}
    </section>
  )
}
