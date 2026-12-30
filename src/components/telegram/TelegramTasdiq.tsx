'use client'

import { useEffect, useRef, useState, useTransition } from 'react'

import { ilovaTasdiq } from '@/app/(frontend)/actions/ilova'
import { tgBoshlash, tgHolat, tgObuna, tgTekshirish } from '@/app/(frontend)/actions/telegram'
import { safeCall } from '@/lib/net'
import { type Shakl, SHAKL_KALITI } from '@/lib/tgchat/sahifa'

import { ilovada, ilovaOch, webApp } from './ilova'
import './telegram.css'

/**
 * Boshlangan tasdiq brauzerda saqlanadi: odam Telegramga o‘tganda sahifa yopilsa yoki qayta yuklansa, ariza qolgan joyidan davom etadi.
 * Kod kutilayotgani 15 daqiqa turadi va kodsiz foyda bermaydi; tasdiqlangani faqat shu oynada saqlanadi.
 */
const XOTIRA_MUDDATI = 15 * 60_000
type Saqlangan = { token: string; url: string; v: number }
const xotira = {
  ol(k: string): Saqlangan | null {
    try {
      const x = JSON.parse(sessionStorage.getItem(k) ?? localStorage.getItem(k) ?? 'null') as Saqlangan | null
      return x && typeof x.token === 'string' && (sessionStorage.getItem(k) || Date.now() - x.v < XOTIRA_MUDDATI) ? x : null
    } catch {
      return null
    }
  },
  qoy(k: string, x: { token: string; url: string } | null, tasdiqlangan = false) {
    try {
      localStorage.removeItem(k)
      sessionStorage.removeItem(k)
      if (x) (tasdiqlangan ? sessionStorage : localStorage).setItem(k, JSON.stringify({ ...x, v: Date.now() }))
    } catch {}
  },
}

const ALOQA = 'Aloqa uzildi. Iltimos, qayta urinib ko‘ring.'

const Belgi = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
    <path d="M21.9 4.3 18.6 19.9c-.2 1.1-.9 1.4-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.3-8.4c.4-.4-.1-.6-.6-.2L6 13.4l-4.9-1.5c-1.1-.3-1.1-1.1.2-1.6L20.4 2.9c.9-.3 1.7.2 1.5 1.4z" />
  </svg>
)

/** Xato obuna haqidami: tasdiq o‘z kuchida qoladi, uni boshidan so‘rash kerak emas */
export const obunaYozuvi = (x: string) => x.includes('kanaliga obuna')

/**
 * Telegram hisobini tasdiqlash: bot ochiladi → “Start” → telefon raqami tugma orqali yuboriladi → kelgan kod shu yerga yoziladi.
 * Tasdiqlangach, shaklga `tgToken` maydoni qo‘shiladi. Bot ulanmagan bo‘lsa, hech narsa ko‘rinmaydi.
 */
export function TelegramTasdiq({ majburiy, tugma = 'Telegram orqali tasdiqlash', err, izoh, obuna, yordam, shakl, onHolat, onTasdiq }: { /** ariza shakli: bot shu sahifaga qaytaradi, boshlangan tasdiq saqlanadi */ shakl?: Shakl; /** “Kod kelmadimi?” havolasi ochadigan sahifa */ yordam?: string; majburiy?: boolean; tugma?: string; err?: string; izoh: string; obuna?: 'ariza' | 'murojaat'; onHolat?: (yoqilgan: boolean) => void; onTasdiq?: (token: string) => void }) {
  const [yoqilgan, setYoqilgan] = useState(false)
  const [havola, setHavola] = useState<{ token: string; url: string } | null>(null)
  const [kod, setKod] = useState('')
  const [kim, setKim] = useState('')
  const [xato, setXato] = useState('')
  const [shart, setShart] = useState<{ nom: string; url: string } | null>(null) // obuna shart bo‘lgan kanal: tasdiqdan oldin ham ko‘rinadi
  const [kanal, setKanal] = useState<{ obuna: boolean; nom: string; url: string } | null>(null)
  const [tugmadan, setTugmadan] = useState(false) // botdagi tugma bilan kirgan: shakl ko‘rinadigan joyga suriladi
  const [sorov, setSorov] = useState<{ token: string; kim: string; tel: string } | null>(null) // tugmadagi hisob: egasi tasdiqlamaguncha arizaga bog‘lanmaydi
  const [raqamsiz, setRaqamsiz] = useState(false) // Telegram ichida: hisob tanilgan, telefon raqami hali yo‘q
  const [pending, start] = useTransition()
  const quti = useRef<HTMLDivElement>(null)
  const holat = useRef(onHolat)
  const tur = useRef(obuna)

  // holat faqat shakl ekranga yaqinlashganda so‘raladi
  useEffect(() => {
    const el = quti.current
    if (!el) return
    const io = new IntersectionObserver(
      (e) => {
        if (!e[0].isIntersecting) return
        io.disconnect()
        fetch(`/api/telegram${tur.current ? `?tur=${tur.current}` : ''}`)
          .then((r) => r.json())
          .then((j: { yoqilgan?: boolean; kanal?: { nom: string; url: string } | null }) => {
            setYoqilgan(!!j.yoqilgan)
            setShart(j.kanal ?? null)
            holat.current?.(!!j.yoqilgan)
          })
          .catch(() => holat.current?.(false))
      },
      { rootMargin: '600px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const joy = shakl && `tg-tasdiq:${shakl}`
  const saqla = (x: { token: string; url: string } | null, tasdiqlangan = false) => joy && xotira.qoy(joy, x, tasdiqlangan)

  // hisob tasdiqlangach, kanalga obunasi ham tekshiriladi
  const obunaSora = async (token: string, qayta = false) => {
    const o = await safeCall(() => tgObuna(token, obuna), { xato: ALOQA })
    if ('xato' in o) return setXato(o.xato)
    setKanal(o.shart ? o : null)
    setXato(qayta && o.shart && !o.obuna ? 'Obuna topilmadi. Kanalda “Qo‘shilish” tugmasini bosib, qayta tekshiring.' : '')
  }

  const bogla = async (token: string, url: string, k: string) => {
    setSorov(null)
    setHavola({ token, url })
    setKim(k)
    saqla({ token, url }, true)
    onTasdiq?.(token)
    if (obuna) await obunaSora(token)
  }

  // botdagi tugma (#tg=…) yoki shu brauzerda boshlangan tasdiq: odam qolgan joyidan davom etadi
  const davom = useRef<(token: string, url: string, botdan: boolean) => void>(() => {})
  useEffect(() => {
    davom.current = (token, url, botdan) =>
      start(async () => {
        const x = await safeCall(() => tgHolat(token), { xato: ALOQA })
        // bot tugmasida doim tasdiqlangan kalit bo‘ladi: kod kutayotgan havola manzildan qabul qilinmaydi
        const r = botdan && 'ochiq' in x ? { xato: 'Bu havola yaroqsiz. Hisobingizni shu yerda tasdiqlang.' } : x
        if ('xato' in r) {
          if (botdan) {
            setYoqilgan(true)
            setXato(r.xato)
            setTugmadan(true)
          }
          else if (r.xato !== ALOQA) saqla(null)
          return
        }
        setXato('')
        setYoqilgan(true) // yaroqli kalit bor: bot ulangan
        holat.current?.(true)
        if ('ochiq' in r) return setHavola({ token, url })
        // birov o‘z tugmasini yuborgan bo‘lishi mumkin: ariza begona Telegramga bog‘lanmasligi uchun avval so‘raladi
        if (botdan) {
          setKim('')
          setHavola(null)
          setSorov({ token, kim: r.kim, tel: r.tel })
          setTugmadan(true)
          return
        }
        await bogla(token, url, r.kim)
      })
  })
  // Telegram ichida ochilgan: hisob allaqachon tanilgan, kod so‘ralmaydi
  const ilovadan = async (): Promise<boolean> => {
    const k = await ilovaOch()
    if (k && !k.ok) {
      setYoqilgan(true)
      setXato(k.message)
      return false
    }
    const r = await safeCall(() => ilovaTasdiq(shakl ?? ''), { xato: ALOQA })
    if ('token' in r) {
      setRaqamsiz(false)
      setYoqilgan(true)
      holat.current?.(true)
      await bogla(r.token, '', r.kim)
      return true
    }
    setRaqamsiz('raqam' in r)
    if ('raqam' in r) setYoqilgan(true)
    return false
  }
  const raqamBer = () =>
    start(async () => {
      setXato('')
      const w = await webApp()
      if (!w?.requestContact) return setXato('Oynani yoping va botda telefon raqamingizni yuboring.')
      if (!(await new Promise<boolean>((r) => w.requestContact!(r)))) return setXato('Ariza uchun telefon raqamingiz kerak.')
      // raqam botga xabar bo‘lib boradi: server uni yozib ulgurguncha bir necha marta so‘raladi
      for (let i = 0; i < 8; i++) {
        if (await ilovadan()) return
        await new Promise((r) => setTimeout(r, 1000))
      }
      setXato('Raqam hali kelmadi. Tugmani qayta bosing.')
    })
  useEffect(() => {
    if (shakl && ilovada()) start(async () => void (await ilovadan())) // faqat ariza shakllarida: “Chiqish”dan keyin kabinet o‘zi qayta ochilmasin
    // eslint-disable-next-line react-hooks/exhaustive-deps -- faqat sahifa ochilganda
  }, [])
  useEffect(() => {
    if (!joy || ilovada()) return
    const oqi = () => {
      const k = SHAKL_KALITI.exec(window.location.hash)?.[1]
      if (k) window.history.replaceState(null, '', window.location.pathname + window.location.search)
      return k
    }
    const k = oqi()
    const x = k ? null : xotira.ol(joy)
    if (k) davom.current(k, '', true)
    else if (x) davom.current(x.token, x.url, false)
    const almash = () => {
      const y = oqi()
      if (y) davom.current(y, '', true)
    }
    window.addEventListener('hashchange', almash)
    return () => window.removeEventListener('hashchange', almash)
  }, [joy])

  useEffect(() => {
    if (tugmadan) quti.current?.scrollIntoView({ block: 'center', behavior: 'instant' })
  }, [tugmadan])

  const boshlash = () =>
    start(async () => {
      setXato('')
      setKod('')
      const r = await safeCall(() => tgBoshlash(shakl), { xato: ALOQA })
      if ('xato' in r) setXato(r.xato)
      else {
        setHavola(r)
        saqla(r)
      }
    })

  const tekshir = (k: string) =>
    start(async () => {
      if (!havola) return
      setXato('')
      const r = await safeCall(() => tgTekshirish(havola.token, k), { ok: false as const, xato: ALOQA })
      if (!r.ok) return setXato(r.xato)
      setKim(r.kim)
      saqla(havola, true)
      onTasdiq?.(havola.token)
      if (obuna) await obunaSora(havola.token)
    })

  // yangi oynada ochiladi: to‘ldirilayotgan ariza yo‘qolmaydi
  const kelmadi = yordam && (
    <a href={yordam} target="_blank" rel="noopener">
      Kod kelmadimi?
    </a>
  )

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
                  saqla(null)
                  setKim('')
                  setHavola(null)
                  setKanal(null)
                  setXato('')
                }}
              >
                O‘zgartirish
              </button>
            </div>
          ) : sorov ? (
            <div className="tg-t__q" role="group" aria-label="Telegram hisobini tasdiqlash">
              <p>
                Ariza <b>{sorov.kim}</b> Telegram hisobiga bog‘lanadi{sorov.tel && <>, telefon raqamining oxiri: <b>{sorov.tel}</b></>}. Natija va guvohnoma ham shu hisobga boradi. Bu Sizning hisobingizmi?
              </p>
              <button type="button" className="tg-t__b" disabled={pending} onClick={() => start(() => bogla(sorov.token, '', sorov.kim))}>
                Ha, meniki
              </button>
              <button type="button" className="tg-t__qayta" disabled={pending} onClick={() => setSorov(null)}>
                Yo‘q, boshqa hisob
              </button>
            </div>
          ) : raqamsiz ? (
            <>
              <button type="button" className="tg-t__b" onClick={raqamBer} disabled={pending} data-xato={err ? '' : undefined}>
                <Belgi />
                {pending ? 'Tekshirilmoqda…' : 'Telefon raqamimni yuborish'}
              </button>
              <small>Raqamni Telegramning o‘zi yuboradi, uni yozish shart emas.</small>
            </>
          ) : !havola ? (
            <>
              {shart && (
                <p className="tg-t__avval">
                  <span>
                    Avval <b>{shart.nom}</b> Telegram kanalimizga obuna bo‘ling, so‘ng hisobingizni tasdiqlang.
                  </span>
                  <a href={shart.url} target="_blank" rel="noopener noreferrer">
                    Kanalga o‘tish
                  </a>
                </p>
              )}
              <button type="button" className="tg-t__b" onClick={boshlash} disabled={pending} data-xato={err ? '' : undefined}>
                <Belgi />
                {pending ? 'Tayyorlanmoqda…' : tugma}
              </button>
              {yordam && (
                <small>
                  Botda “Start”, so‘ng “Telefon raqamimni yuborish” tugmasini bosing, kelgan 6 xonali kodni shu yerga kiriting. {kelmadi}
                </small>
              )}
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
                      aria-invalid={xato || err ? true : undefined}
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
              {kelmadi && <small>{kelmadi}</small>}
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
                    Davom etish uchun <b>{kanal.nom}</b> Telegram kanalimizga obuna bo‘ling.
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
          {(xato || (err && !(kim && kanal?.obuna && obunaYozuvi(err)))) && (
            <small className="tg-t__x" role="alert">
              {xato || err}
            </small>
          )}
        </>
      )}
    </div>
  )
}
