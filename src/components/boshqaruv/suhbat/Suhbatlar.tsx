'use client'

import { useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, useTransition } from 'react'

import type { Saralash, Sonlar, SuhbatQator, SuhbatToliq } from '@/lib/boshqaruv/suhbat'
import { javobShartEmas, javobYubor, mavzuQoy, suhbatYopish, type TayyorJavob, tayyorOchir, tayyorQosh, yetakchigaYubor, yonMalumot, type YonMalumot } from '@/lib/boshqaruv/suhbat-actions'
import { APPEAL_TYPE } from '@/lib/boshqaruv/inbox-config'
import { qisqaVaqt } from '@/lib/boshqaruv/vaqt'
import { type Mavzu, MAVZULAR, mavzuBelgisi } from '@/lib/mavzu'

import { xabarMuddati, xato, YANGILANDI } from '../amal'
import { Icon } from '../Icon'
import './suhbat.css'
import { Lenta } from './Lenta'
import { yanaSuhbat } from './yana'
import { Yon } from './Yon'

const TURLAR: { v: Saralash; t: string }[] = [
  { v: 'kut', t: 'Javobsiz' },
  { v: 'ochiq', t: 'Hammasi' },
  { v: 'yopilgan', t: 'Yopilgan' },
]
const javobBeriladi = (x: SuhbatToliq['murojaatlar'][number]) => x.holat !== 'yopildi' && x.ijro !== 'yetakchida' && x.ijro !== 'natija'
// harf butun olinadi: bezakli belgilar (𝓷) ikki bo‘lakdan iborat, yarmi olinsa sahifa brauzerda boshqacha chiqadi
const harf = (s: string) => ([...s.replace(/^[^\p{L}\d]+/u, '')][0] ?? '?').toLocaleUpperCase('uz')

type P = { son: Sonlar; tur: Saralash; boshlangich: SuhbatQator[]; jami: number; tanlangan: number | null; /** havola aynan shu murojaatga olib kelgan */ murojaat: number | null; tayyor: TayyorJavob[]; ulangan: boolean; isAdmin: boolean }

/** Murojaat va Telegram suhbatlari bitta oynada: chapda navbat, o‘rtada yozishma, yonda odam va murojaat bo‘yicha amallar */
export function Suhbatlar({ boshlangich, jami: jamiBosh, tanlangan, murojaat, tayyor: tayyorBosh, ulangan, tur: turBosh, son: sonBosh, isAdmin }: P) {
  const [royxat, setRoyxat] = useState(boshlangich)
  // oxirgi 60 tadan keyingilari “Yana ko‘rsatish” bilan qo‘shiladi
  const [eski, setEski] = useState<SuhbatQator[]>([])
  const [jami, setJami] = useState(jamiBosh)
  const [tur, setTur] = useState<Saralash>(turBosh)
  const [mavzu, setMavzu] = useState<Mavzu | null>(null)
  const [q, setQ] = useState('')
  const [son, setSon] = useState(sonBosh)
  const [id, setId] = useState(tanlangan)
  const [s, setS] = useState<SuhbatToliq | null>(null)
  // yon ustunda ochiq murojaat; `nishon` — yozilayotgan javob qaysi murojaatga (null — oddiy xabar)
  const [mur, setMur] = useState<number | null>(murojaat)
  const [nishon, setNishon] = useState<number | null>(null)
  const [yop, setYop] = useState(true)
  const [yon, setYon] = useState<YonMalumot | null>(null)
  const [yonOchiq, setYonOchiq] = useState(false)
  const [aloqa, setAloqa] = useState(true)
  const [qoralama, setQoralama] = useState<Record<number, string>>({})
  const [fayl, setFayl] = useState<File | null>(null)
  const [tayyor, setTayyor] = useState(tayyorBosh)
  const [tayyorOchiq, setTayyorOchiq] = useState(false)
  const [yetakchigami, setYetakchigami] = useState<number | null>(null)
  const [toast, setToast] = useState<{ t: string; bad?: boolean } | null>(null)
  const [pending, start] = useTransition()
  const oxiri = useRef<HTMLDivElement>(null)
  const oyna = useRef<HTMLDivElement>(null)
  const faylEl = useRef<HTMLInputElement>(null)
  const matnEl = useRef<HTMLTextAreaElement>(null)
  const joriy = useRef(id)
  const filtr = useRef(`${turBosh}||`)
  const matn = id ? (qoralama[id] ?? '') : ''
  const setMatn = (v: string) => id && setQoralama((o) => ({ ...o, [id]: v }))

  const say = (t: string, bad?: boolean) => {
    setToast({ t, bad })
    window.setTimeout(() => setToast(null), xabarMuddati(t))
  }

  const yangila = useCallback(async () => {
    const kim = joriy.current
    const kalit = `${tur}|${q}|${mavzu ?? ''}`
    try {
      const [r, c] = await Promise.all([
        fetch(`/api/suhbat?${new URLSearchParams({ tur, q, mavzu: mavzu ?? '' })}`),
        kim ? fetch(`/api/suhbat/${kim}${document.visibilityState === 'visible' ? '?oqildi' : ''}`) : null,
      ])
      if (!r.ok) throw new Error()
      const j = (await r.json()) as { royxat: SuhbatQator[]; son: Sonlar }
      const l = j.royxat.map((x) => (x.id === kim && document.visibilityState === 'visible' ? { ...x, yangi: 0 } : x))
      // javob kelguncha varaq yoki qidiruv almashgan bo‘lsa, eski ro‘yxat yangisining ustiga yozilmaydi
      if (filtr.current !== kalit) return
      setSon(j.son)
      window.dispatchEvent(new CustomEvent('bq:navbat', { detail: j.son.kut }))
      // ochib turilgan suhbat o‘qilgan bo‘lsa ham, boshqasiga o‘tilguncha ro‘yxatdagi joyida qoladi
      setRoyxat((o) => {
        const i = o.findIndex((x) => x.id === kim)
        return i < 0 || q || l.some((x) => x.id === kim) ? l : [...l.slice(0, i), { ...o[i], yangi: 0 }, ...l.slice(i)]
      })
      // javob kelguncha boshqa suhbat ochilgan bo‘lsa, eskisi ko‘rsatilmaydi
      if (c?.ok && joriy.current === kim) setS((await c.json()) as SuhbatToliq)
      setAloqa(true)
    } catch {
      setAloqa(false)
    }
  }, [tur, q, mavzu])

  useEffect(() => {
    filtr.current = `${tur}|${q}|${mavzu ?? ''}`
  }, [tur, q, mavzu])
  // yozilayotgan javob boshqa sahifaga o‘tib qaytganda ham turadi (faqat shu varaqda, brauzer yopilguncha)
  const tiklandi = useRef(false)
  useEffect(() => {
    if (!tiklandi.current) {
      tiklandi.current = true
      try {
        const o = JSON.parse(sessionStorage.getItem('bq-qoralama') ?? 'null') as Record<number, string> | null
        // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage faqat brauzerda o‘qiladi
        if (o && typeof o === 'object') setQoralama((x) => ({ ...o, ...x }))
      } catch {}
      return
    }
    try {
      sessionStorage.setItem('bq-qoralama', JSON.stringify(Object.fromEntries(Object.entries(qoralama).filter(([, v]) => v.trim()))))
    } catch {}
  }, [qoralama])

  // varaq yoki qidiruv o‘zgarganda ro‘yxat boshidan boshlanadi va jami son qayta olinadi
  const birinchi = useRef(true)
  useEffect(() => {
    if (birinchi.current) {
      birinchi.current = false
      return
    }
    let bekor = false
    const k = window.setTimeout(async () => {
      const r = await yanaSuhbat(tur, mavzu ?? '', q, 0).catch(() => null)
      if (r && !bekor) setJami(r.jami)
    }, q ? 300 : 0)
    return () => {
      bekor = true
      window.clearTimeout(k)
    }
  }, [tur, q, mavzu])
  const saralash = (t: Saralash, matn: string, m: Mavzu | null = null) => {
    setTur(t)
    setMavzu(m)
    setQ(matn)
    setEski([])
  }
  const qatorlar = eski.length ? [...royxat, ...eski.filter((x) => !royxat.some((y) => y.id === x.id))] : royxat
  const yana = () =>
    start(async () => {
      const r = await yanaSuhbat(tur, mavzu ?? '', q, qatorlar.length).catch(xato)
      if ('ok' in r) return say(r.message, true)
      setEski((o) => [...o, ...r.qatorlar.filter((x) => !o.some((y) => y.id === x.id))])
      // qolgani boshqa varaqqa o‘tgan bo‘lsa, tugma ham yo‘qoladi
      setJami(r.qatorlar.some((x) => !qatorlar.some((y) => y.id === x.id)) ? r.jami : qatorlar.length)
    })

  // 4 soniyada bir yangilanadi; varaq yashirin bo‘lsa, so‘rov yuborilmaydi
  useEffect(() => {
    const k = window.setTimeout(yangila, q ? 300 : 0)
    const t = window.setInterval(() => document.visibilityState === 'visible' && void yangila(), 4000)
    const v = () => document.visibilityState === 'visible' && void yangila()
    document.addEventListener('visibilitychange', v)
    return () => {
      window.clearTimeout(k)
      window.clearInterval(t)
      document.removeEventListener('visibilitychange', v)
    }
  }, [yangila, q, id])

  const suhbatId = s?.suhbat.id
  // murojaatlari yuklangach yoki holati o‘zgargach: qaysi biri ochiq va javob qaysi biriga ketishi aniqlanadi
  const holati = s ? `${s.suhbat.id}|${s.murojaatlar.map((x) => `${x.id}${x.holat}${x.ijro ?? ''}`).join()}` : ''
  const [korilganHolat, setKorilganHolat] = useState('')
  if (s && holati !== korilganHolat) {
    setKorilganHolat(holati)
    const boshqaSuhbat = korilganHolat.split('|')[0] !== String(s.suhbat.id)
    const m = s.murojaatlar.find((x) => x.id === mur) ?? s.murojaatlar.find((x) => x.id === s.suhbat.murojaat) ?? s.murojaatlar[0] ?? null
    setMur(m?.id ?? null)
    const ochiq = (n: number | null) => s.murojaatlar.some((x) => x.id === n && javobBeriladi(x))
    if (boshqaSuhbat || (nishon && !ochiq(nishon))) setNishon(ochiq(m?.id ?? null) ? m!.id : s.suhbat.bloklangan ? (s.murojaatlar.find(javobBeriladi)?.id ?? null) : null)
    if (boshqaSuhbat) setYop(true)
  }
  const yonNavbat = useRef(0)
  const yonYangila = useCallback(async (n: number, m: number | null) => {
    // tez almashtirilganda kech kelgan eski javob yangisini bosib ketmaydi
    const navbat = ++yonNavbat.current
    const r = await yonMalumot(n, m).catch(() => null)
    if (r && joriy.current === n && navbat === yonNavbat.current) setYon(r)
  }, [])
  useEffect(() => {
    if (suhbatId && holati) void yonYangila(suhbatId, mur)
  }, [suhbatId, mur, holati, yonYangila])

  // yangi xabarda pastga tushiladi — faqat xodim suhbat oxirida turgan bo‘lsa
  const oxirgi = s?.lenta.at(-1)
  const oxirgiId = oxirgi && `${oxirgi.k}${oxirgi.id}`
  const korilgan = useRef<number | undefined>(undefined)
  useEffect(() => {
    const o = oyna.current
    if (!o) return
    const yangiSuhbat = korilgan.current !== suhbatId
    const karta = yangiSuhbat && murojaat && document.getElementById(`murojaat-${murojaat}`)
    if (karta) karta.scrollIntoView({ block: 'start' })
    else if (yangiSuhbat || o.scrollHeight - o.scrollTop - o.clientHeight < 260) oxiri.current?.scrollIntoView({ block: 'end' })
    korilgan.current = suhbatId
  }, [oxirgiId, suhbatId, murojaat])

  const och = (n: number | null) => {
    joriy.current = n
    korilgan.current = undefined // ochilganda oxirgi xabarga tushiladi
    setId(n)
    setS(null)
    setMur(null)
    setNishon(null)
    setYon(null)
    setYonOchiq(false)
    setKorilganHolat('')
    setFayl(null)
    setTayyorOchiq(false)
    window.history.replaceState(null, '', n ? `/boshqaruv/suhbatlar?id=${n}` : '/boshqaruv/suhbatlar')
  }

  // “Orqaga” tugmasi yoki brauzer manzilni almashtirsa, ochiq suhbat ham shunga moslashadi
  const manzildagi = Number(useSearchParams().get('id')) || null
  const oldingiManzil = useRef(manzildagi)
  useEffect(() => {
    // birinchi ochilishda server tanlagani turadi: `?murojaat=` havolasida `id` bo‘lmaydi
    if (oldingiManzil.current === manzildagi) return
    oldingiManzil.current = manzildagi
    // eslint-disable-next-line react-hooks/set-state-in-effect -- manzil tashqi holat: u o‘zgarganda ekran ergashadi
    if (manzildagi !== (joriy.current ?? null)) och(manzildagi)
  }, [manzildagi])

  const murTanla = (n: number) => {
    setMur(n)
    if (s?.murojaatlar.some((x) => x.id === n && javobBeriladi(x))) setNishon(n)
    setYonOchiq(false)
    document.getElementById(`murojaat-${n}`)?.scrollIntoView({ block: 'center' })
  }
  const mavzula = (m: Mavzu) =>
    s &&
    start(async () => {
      const ochiq = s.murojaatlar.find((x) => x.id === mur && x.holat !== 'yopildi')
      const r = await mavzuQoy(s.suhbat.id, m, ochiq?.id ?? null).catch(xato)
      say(r.message, !r.ok)
      await yangila()
    })

  const yubor = () => {
    if (!id || pending || (!matn.trim() && !fayl)) return
    const kimga = id
    const fd = new FormData()
    fd.set('id', String(kimga))
    fd.set('matn', matn)
    if (nishon) fd.set('murojaat', String(nishon))
    if (nishon && yop) fd.set('yop', '1')
    if (fayl) fd.set('fayl', fayl)
    start(async () => {
      const r = await javobYubor(fd).catch((e) => (xato(e).message === YANGILANDI ? xato(e) : { ok: false, message: 'Aloqa uzildi. Xabar yuborilgan-yuborilmaganini suhbatdan tekshiring.' }))
      if (r.ok) {
        setQoralama((o) => ({ ...o, [kimga]: '' }))
        setFayl(null)
        if (faylEl.current) faylEl.current.value = ''
      }
      if (!r.ok || nishon) say(r.message, !r.ok)
      await yangila()
      oxiri.current?.scrollIntoView({ block: 'end' })
      matnEl.current?.focus()
    })
  }

  const ochiqlari = s?.murojaatlar.filter(javobBeriladi) ?? []

  return (
    <div className={['content sx', id && 'has-item', yonOchiq && 'yon-ochiq'].filter(Boolean).join(' ')}>
      <section className="card sx__list" aria-label="Suhbatlar">
        <nav className="seg" aria-label="Saralash">
          {TURLAR.map((t) => (
            <button key={t.v} type="button" className={tur === t.v && !q ? 'is-act' : undefined} onClick={() => saralash(t.v, '')}>
              {t.t}
              {t.v === 'kut' && son.kut > 0 && <em className="is-yangi">{son.kut}</em>}
            </button>
          ))}
        </nav>
        <label className="field-search">
          <Icon name="search" size={18} />
          <input type="search" value={q} onChange={(e) => saralash(tur, e.target.value, mavzu)} placeholder="Ism, username, raqam yoki matn bo‘yicha qidirish" aria-label="Qidirish" />
        </label>
        <div className="sx__filtr" role="group" aria-label="Mavzu bo‘yicha">
          <button type="button" aria-pressed={!mavzu} onClick={() => saralash(tur, q)}>
            Barchasi
          </button>
          {MAVZULAR.filter((m) => son.mavzular[m.v] || mavzu === m.v).map((m) => (
            <button key={m.v} type="button" aria-pressed={mavzu === m.v} onClick={() => saralash(tur, q, mavzu === m.v ? null : m.v)}>
              {m.t} <small>{son.mavzular[m.v] ?? 0}</small>
            </button>
          ))}
        </div>
        {!ulangan && <p className="sx__ogoh">Bot hali ulanmagan. Sozlamalarga TG_CHAT_BOT_TOKEN qo‘shilgach, suhbatlar shu yerda ko‘rinadi.</p>}
        {!aloqa && <p className="sx__ogoh">Server bilan aloqa yo‘q. Qayta urinilmoqda.</p>}
        {qatorlar.length === 0 ? (
          <div className="empty-state">
            <Icon name="chat" size={32} />
            <b>{q ? 'Qidiruv bo‘yicha suhbat topilmadi' : tur === 'kut' ? 'Javob kutayotgan murojaat yoki savol yo‘q' : 'Suhbat yo‘q'}</b>
          </div>
        ) : (
          <ul className="sx__rows">
            {qatorlar.map((r) => (
              <li key={r.id}>
                <button type="button" className={['sx__row', r.id === id && 'is-act', r.yangi > 0 && 'is-yangi'].filter(Boolean).join(' ')} aria-current={r.id === id ? 'true' : undefined} onClick={() => och(r.id)}>
                  <span className="ava">{harf(r.kim)}</span>
                  <span className="sx__rt">
                    <span>
                      <b>{r.kim}</b>
                      <small>{r.kutmoqda && tur === 'kut' ? qisqaVaqt(r.kutmoqda) : r.vaqt ? qisqaVaqt(r.vaqt) : ''}</small>
                    </span>
                    <span>
                      <span className="sx__ox">
                        {r.kimdan === 'kengash' && 'Kengash: '}
                        {r.oxirgi}
                      </span>
                      {r.yangi > 0 && <em aria-label={`${r.yangi} ta o‘qilmagan xabar`}>{r.yangi}</em>}
                    </span>
                    <span>
                      <i className={`pill no-dot t-${mavzuBelgisi(r.mavzu).tone}`}>
                        {mavzuBelgisi(r.mavzu).t}
                        {r.murojaat && `, № ${r.murojaat}`}
                      </i>
                      {r.kutmoqda
                        ? tur !== 'kut' && <i className="sx__h is-kut">Javobsiz</i>
                        : r.kimdan === 'kengash' && (
                            <i className="sx__h">
                              <Icon name="check" size={13} />
                              Javob berilgan
                            </i>
                          )}
                    </span>
                  </span>
                </button>
              </li>
            ))}
            {qatorlar.length >= 60 && jami > qatorlar.length && (
              <li className="sx__yana">
                <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={yana}>
                  Yana ko‘rsatish
                </button>
                <small>
                  {jami} ta suhbatdan {qatorlar.length} tasi ko‘rsatildi
                </small>
              </li>
            )}
          </ul>
        )}
      </section>

      <section className="card sx__view" aria-label="Yozishma">
        {!id ? (
          <div className="empty-state">
            <Icon name="chat" size={32} />
            <b>Suhbatni tanlang</b>
          </div>
        ) : !s ? (
          <div className="empty-state">
            <span>Yuklanmoqda…</span>
          </div>
        ) : (
          <>
            <header className="sx__bosh">
              <span className="ava">{harf(s.suhbat.kim)}</span>
              <div>
                <h2>{s.suhbat.kim}</h2>
                <p>
                  {s.suhbat.id < 0 ? 'Telegrami yo‘q, saytdagi shakl orqali yozgan' : s.suhbat.bloklangan ? 'Botni to‘xtatgan' : (yon?.odam?.joy || 'Telegram orqali')}
                </p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm sx__yon-t" aria-expanded={yonOchiq} onClick={() => setYonOchiq((o) => !o)}>
                {yonOchiq ? 'Yozishma' : 'Ma’lumoti'}
              </button>
              {s.suhbat.id > 0 && <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await suhbatYopish(s.suhbat.id, !s.suhbat.yopilgan).catch(xato)
                    if (r.ok) setEski((l) => l.filter((x) => x.id !== s.suhbat.id))
                    say(r.message, !r.ok)
                    await yangila()
                  })
                }
              >
                {s.suhbat.yopilgan ? 'Qayta ochish' : 'Suhbatni yopish'}
              </button>}
            </header>
            {s.suhbat.savol && s.suhbat.kutmoqda && (
              <p className="sx__kut">
                <span>Javob kutmoqda: {qisqaVaqt(s.suhbat.kutmoqda)} dan beri</span>
                <span className="sx__kut-t">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const r = await javobShartEmas(s.suhbat.id).catch(xato)
                      say(r.message, !r.ok)
                      await yangila()
                    })
                  }
                >
                  Javob shart emas
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={pending}
                  onClick={() =>
                    // bir bosishda ketib qolmasin: xabar yetakchiga borgach, qaytarib bo‘lmaydi
                    yetakchigami !== s.suhbat.id ? setYetakchigami(s.suhbat.id) : start(async () => {
                      const r = await yetakchigaYubor(s.suhbat.id).catch(xato)
                      setYetakchigami(null)
                      say(r.message, !r.ok)
                      await yangila()
                    })
                  }
                >
                  {yetakchigami === s.suhbat.id ? 'Tasdiqlang: yetakchisiga yuborilsin' : 'Yetakchisiga yuborish'}
                </button>
                </span>
              </p>
            )}
            <div className="sx__oyna" ref={oyna} role="log" aria-label="Xabarlar" tabIndex={0}>
              <Lenta s={s} tanlangan={mur} />
              <div ref={oxiri} />
            </div>

            {s.suhbat.bloklangan && !ochiqlari.length ? (
              <p className="sx__ogoh">Foydalanuvchi botni bloklagan, unga xabar yuborib bo‘lmaydi.</p>
            ) : s.suhbat.id < 0 && !ochiqlari.length ? (
              <p className="sx__ogoh">{s.murojaatlar[0]?.holat === 'yopildi' ? 'Murojaat yopilgan.' : 'Murojaat yetakchi ijrosida.'}</p>
            ) : (
              <div className="sx__yoz">
                {ochiqlari.length > 0 && (
                  <div className="sx__nishon" role="radiogroup" aria-label="Javob nimaga yoziladi">
                    <span>Javob:</span>
                    {ochiqlari.map((x) => (
                      <button key={x.id} type="button" role="radio" aria-checked={nishon === x.id} onClick={() => (setNishon(x.id), setMur(x.id))}>
                        № {x.id} {APPEAL_TYPE[x.tur].t.toLocaleLowerCase('uz')}ga
                      </button>
                    ))}
                    {s.suhbat.id > 0 && !s.suhbat.bloklangan && (
                      <button type="button" role="radio" aria-checked={!nishon} onClick={() => setNishon(null)}>
                        Oddiy xabar
                      </button>
                    )}
                  </div>
                )}
                {(s.suhbat.id < 0 || s.suhbat.bloklangan) && <p className="sx__izoh">Javob Telegram orqali bormaydi: u saqlanadi, odamga telefon yoki elektron pochta orqali o‘zingiz yetkazasiz.</p>}
                {tayyorOchiq && (
                  <div className="sx__tayyor">
                    {tayyor.length === 0 && <p>Tayyor javob yo‘q. Matnni yozib, “Matnni saqlash” tugmasini bosing.</p>}
                    <ul>
                      {tayyor.map((t) => (
                        <li key={t.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setMatn(matn.trim() ? `${matn.trimEnd()}\n${t.text}` : t.text)
                              setTayyorOchiq(false)
                              matnEl.current?.focus()
                            }}
                          >
                            {t.text}
                          </button>
                          <button
                            type="button"
                            aria-label="Tayyor javobni o‘chirish"
                            title="O‘chirish"
                            onClick={() =>
                              start(async () => {
                                const r = await tayyorOchir(t.id).catch(xato)
                                if (r.ok) setTayyor((l) => l.filter((y) => y.id !== t.id))
                                say(r.message, !r.ok)
                              })
                            }
                          >
                            <Icon name="trash" size={16} />
                          </button>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={pending || matn.trim().length < 3}
                      onClick={() =>
                        start(async () => {
                          const r = await tayyorQosh(matn).catch(xato)
                          if ('javob' in r && r.javob) setTayyor((l) => [...l, r.javob!])
                          say(r.message, !r.ok)
                        })
                      }
                    >
                      <Icon name="plus" size={16} />
                      Matnni saqlash
                    </button>
                  </div>
                )}
                {fayl && (
                  <p className="sx__tanlangan">
                    <Icon name="file" size={16} />
                    <span>{fayl.name}</span>
                    <button
                      type="button"
                      aria-label="Faylni olib tashlash"
                      onClick={() => {
                        setFayl(null)
                        if (faylEl.current) faylEl.current.value = ''
                      }}
                    >
                      <Icon name="x" size={16} />
                    </button>
                  </p>
                )}
                <textarea
                  ref={matnEl}
                  className="inp"
                  rows={3}
                  maxLength={nishon ? 3000 : 4000}
                  value={matn}
                  placeholder={nishon ? `№ ${nishon} murojaatga javob yozing` : 'Javob yozing'}
                  aria-label="Javob matni"
                  onChange={(e) => setMatn(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                      e.preventDefault()
                      yubor()
                    }
                  }}
                />
                <div className="sx__amal">
                  {s.suhbat.id > 0 && <label className="btn btn-ghost btn-sm">
                    <Icon name="clip" size={16} />
                    <span className="sx__t">Fayl</span>
                    <input ref={faylEl} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.ppt,.pptx" onChange={(e) => setFayl(e.target.files?.[0] ?? null)} />
                  </label>}
                  <button type="button" className="btn btn-ghost btn-sm" aria-expanded={tayyorOchiq} onClick={() => setTayyorOchiq((o) => !o)}>
                    <Icon name="list" size={16} />
                    <span className="sx__t">Tayyor javoblar</span>
                  </button>
                  {nishon && (
                    <label className="sx__yop">
                      <input type="checkbox" checked={yop} onChange={(e) => setYop(e.target.checked)} />
                      <span>
                        <span className="sx__t">Javob bilan murojaat </span>yopilsin
                      </span>
                    </label>
                  )}
                  <button type="button" className="btn btn-primary btn-sm" disabled={pending || (nishon ? matn.trim().length < 10 : !matn.trim() && !fayl)} onClick={yubor} title="Ctrl + Enter">
                    <Icon name="send" size={16} />
                    {pending ? 'Yuborilmoqda…' : s.suhbat.id < 0 || s.suhbat.bloklangan ? 'Saqlash' : 'Yuborish'}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
      {s && (
        <aside className="card sx__yon" aria-label="Odam va murojaat ma’lumoti">
          <button type="button" className="btn btn-ghost btn-sm sx__yon-t" onClick={() => setYonOchiq(false)}>
            <Icon name="chev" size={16} className="flip" />
            Yozishmaga qaytish
          </button>
          <Yon s={s} yon={yon} tanlangan={mur} tanla={murTanla} mavzuQoy={mavzula} say={say} yangila={() => void Promise.all([yangila(), yonYangila(s.suhbat.id, mur)])} isAdmin={isAdmin} pending={pending} />
        </aside>
      )}
      {toast && (
        <div className={toast.bad ? 'toast is-bad' : 'toast'} role="status">
          <Icon name={toast.bad ? 'alert' : 'check'} size={18} />
          {toast.t}
        </div>
      )}
    </div>
  )
}
