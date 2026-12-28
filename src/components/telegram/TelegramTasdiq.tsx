'use client'

import { useEffect, useRef, useState, useTransition } from 'react'

import { tgBoshlash, tgObuna, tgTekshirish } from '@/app/(frontend)/actions/telegram'
import { safeCall } from '@/lib/net'

import './telegram.css'

const ALOQA = 'Aloqa uzildi. Iltimos, qayta urinib ko‘ring.'

const Belgi = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
    <path d="M21.9 4.3 18.6 19.9c-.2 1.1-.9 1.4-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.3-8.4c.4-.4-.1-.6-.6-.2L6 13.4l-4.9-1.5c-1.1-.3-1.1-1.1.2-1.6L20.4 2.9c.9-.3 1.7.2 1.5 1.4z" />
  </svg>
)

/**
 * Telegram hisobini tasdiqlash: bot ochiladi → “Start” → telefon raqami tugma orqali yuboriladi → kelgan kod shu yerga yoziladi.
 * Tasdiqlangach, shaklga `tgToken` maydoni qo‘shiladi. Bot ulanmagan bo‘lsa, hech narsa ko‘rinmaydi.
 */
export function TelegramTasdiq({ majburiy, err, izoh, obuna, onHolat, onTasdiq }: { majburiy?: boolean; err?: string; izoh: string; obuna?: boolean; onHolat?: (yoqilgan: boolean) => void; onTasdiq?: (token: string) => void }) {
  const [yoqilgan, setYoqilgan] = useState(false)
  const [havola, setHavola] = useState<{ token: string; url: string } | null>(null)
  const [kod, setKod] = useState('')
  const [kim, setKim] = useState('')
  const [xato, setXato] = useState('')
  const [kanal, setKanal] = useState<{ obuna: boolean; nom: string; url: string } | null>(null)
  const [pending, start] = useTransition()
  const quti = useRef<HTMLDivElement>(null)
  const holat = useRef(onHolat)

  // holat faqat shakl ekranga yaqinlashganda so‘raladi
  useEffect(() => {
    const el = quti.current
    if (!el) return
    const io = new IntersectionObserver(
      (e) => {
        if (!e[0].isIntersecting) return
        io.disconnect()
        fetch('/api/telegram')
          .then((r) => r.json())
          .then((j: { yoqilgan?: boolean }) => {
            setYoqilgan(!!j.yoqilgan)
            holat.current?.(!!j.yoqilgan)
          })
          .catch(() => holat.current?.(false))
      },
      { rootMargin: '600px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const boshlash = () =>
    start(async () => {
      setXato('')
      setKod('')
      const r = await safeCall(tgBoshlash, { xato: ALOQA })
      if ('xato' in r) setXato(r.xato)
      else setHavola(r)
    })

  const tekshir = (k: string) =>
    start(async () => {
      if (!havola) return
      setXato('')
      const r = await safeCall(() => tgTekshirish(havola.token, k), { ok: false as const, xato: ALOQA })
      if (!r.ok) return setXato(r.xato)
      setKim(r.kim)
      onTasdiq?.(havola.token)
      if (obuna) await obunaSora(havola.token)
    })

  // a’zolik arizasida: hisob tasdiqlangach, kanalga obunasi ham tekshiriladi
  const obunaSora = async (token: string, qayta = false) => {
    const o = await safeCall(() => tgObuna(token), { xato: ALOQA })
    if ('xato' in o) return setXato(o.xato)
    setKanal(o.shart ? o : null)
    setXato(qayta && o.shart && !o.obuna ? 'Obuna topilmadi. Kanalda “Qo‘shilish” tugmasini bosib, qayta tekshiring.' : '')
  }

  return (
    <div className="tg-t" ref={quti} data-maydon="telegram">
      {(yoqilgan || err) && (
        <>
          <p className="tg-t__s">
            Telegram {majburiy && <i aria-hidden="true">*</i>}
          </p>
          {kim ? (
            <div className="tg-t__ok" role="status">
              <Belgi />
              <span>
                <b>{kim}</b> tasdiqlandi
              </span>
              <input type="hidden" name="tgToken" value={havola?.token ?? ''} />
              <button
                type="button"
                onClick={() => {
                  setKim('')
                  setHavola(null)
                  setKanal(null)
                  setXato('')
                }}
              >
                O‘zgartirish
              </button>
            </div>
          ) : !havola ? (
            <>
              <button type="button" className="tg-t__b" onClick={boshlash} disabled={pending} data-xato={err ? '' : undefined}>
                <Belgi />
                {pending ? 'Tayyorlanmoqda…' : 'Telegram orqali tasdiqlash'}
              </button>
              <small>{izoh}</small>
            </>
          ) : (
            <div className="tg-t__q">
              <ol>
                <li>
                  <a className="tg-t__b" href={havola.url} target="_blank" rel="noopener noreferrer">
                    <Belgi />
                    Botni ochish
                  </a>
                  <span>Botda “Start”, so‘ng “Telefon raqamimni yuborish” tugmasini bosing.</span>
                </li>
                <li>
                  <label>
                    <span>Botdan kelgan 6 xonali kod</span>
                    <input
                      value={kod}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      placeholder="000000"
                      aria-invalid={xato ? true : undefined}
                      onKeyDown={(e) => {
                        if (e.key !== 'Enter') return
                        e.preventDefault() // Enter butun shaklni yuborib qo‘ymasin
                        if (kod.length === 6) tekshir(kod)
                      }}
                      onChange={(e) => {
                        const k = e.target.value.replace(/\D/g, '').slice(0, 6)
                        setKod(k)
                        if (k.length === 6) tekshir(k)
                      }}
                    />
                  </label>
                </li>
              </ol>
              <button type="button" className="tg-t__qayta" onClick={boshlash} disabled={pending}>
                Qaytadan boshlash
              </button>
            </div>
          )}
          {kim && kanal && (
            <div className={kanal.obuna ? 'tg-t__kanal is-bor' : 'tg-t__kanal'} role="status">
              {kanal.obuna ? (
                <span>
                  <b>{kanal.nom}</b> kanaliga obuna tasdiqlandi
                </span>
              ) : (
                <>
                  <p>
                    Guvohnoma olish uchun <b>{kanal.nom}</b> Telegram kanalimizga obuna bo‘ling.
                  </p>
                  <a className="tg-t__b" href={kanal.url} target="_blank" rel="noopener noreferrer">
                    <Belgi />
                    Kanalga o‘tish
                  </a>
                  <button type="button" className="tg-t__tek" disabled={pending} onClick={() => start(() => obunaSora(havola?.token ?? '', true))}>
                    {pending ? 'Tekshirilmoqda…' : 'Obunani tekshirish'}
                  </button>
                </>
              )}
            </div>
          )}
          {(xato || (err && (!havola || (kim && !(kanal?.obuna && err.includes('kanaliga obuna')))))) && (
            <small className="tg-t__x" role="alert">
              {xato || err}
            </small>
          )}
        </>
      )}
    </div>
  )
}
