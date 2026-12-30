'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState, useTransition } from 'react'

import type { Saralash, SuhbatQator, SuhbatToliq, SuhbatXabar } from '@/lib/boshqaruv/suhbat'
import { javobShartEmas, javobYubor, suhbatYopish, type TayyorJavob, tayyorOchir, tayyorQosh, yetakchigaYubor } from '@/lib/boshqaruv/suhbat-actions'
import { bugunSarlavha, qisqaVaqt, soatDaqiqa } from '@/lib/boshqaruv/vaqt'

import { xabarMuddati, xato, YANGILANDI } from '../amal'
import { Icon } from '../Icon'
import './suhbat.css'
import { yanaSuhbat } from './yana'

const TURLAR: { v: Saralash; t: string }[] = [
  { v: 'yangi', t: 'O‘qilmagan' },
  { v: 'kut', t: 'Javobsiz' },
  { v: 'ochiq', t: 'Hammasi' },
  { v: 'yopilgan', t: 'Yopilgan' },
]
const harf = (s: string) => (s.replace(/^[^\p{L}\d]+/u, '')[0] ?? '?').toLocaleUpperCase('uz')

function Fayl({ x }: { x: SuhbatXabar }) {
  if (!x.fayl) return null
  const src = `/api/suhbat/fayl/${x.id}`
  if (x.fayl.tur === 'rasm')
    return (
      <a href={src} target="_blank" rel="noopener noreferrer">
        {/* eslint-disable-next-line @next/next/no-img-element -- maxfiy fayl, faqat xodim sessiyasi bilan ochiladi */}
        <img src={src} alt={x.fayl.nom} loading="lazy" />
      </a>
    )
  if (x.fayl.tur === 'ovoz') return <audio controls preload="none" src={src} />
  if (x.fayl.tur === 'video') return <video controls preload="none" src={src} />
  return (
    <a className="sx__fayl" href={src}>
      <Icon name="file" size={20} />
      <span>{x.fayl.nom}</span>
    </a>
  )
}

export function Suhbatlar({ boshlangich, jami: jamiBosh, tanlangan, tayyor: tayyorBosh, ulangan, tur: turBosh, son: sonBosh }: { son: { yangi: number; kut: number }; tur: Saralash; boshlangich: SuhbatQator[]; jami: number; tanlangan: number | null; tayyor: TayyorJavob[]; ulangan: boolean }) {
  const [royxat, setRoyxat] = useState(boshlangich)
  // oxirgi 60 tadan keyingilari “Yana ko‘rsatish” bilan qo‘shiladi
  const [eski, setEski] = useState<SuhbatQator[]>([])
  const [sahifa, setSahifa] = useState(1)
  const [jami, setJami] = useState(jamiBosh)
  const [tur, setTur] = useState<Saralash>(turBosh)
  const [q, setQ] = useState('')
  const [son, setSon] = useState(sonBosh)
  const [id, setId] = useState(tanlangan)
  const [s, setS] = useState<SuhbatToliq | null>(null)
  const [aloqa, setAloqa] = useState(true)
  const [qoralama, setQoralama] = useState<Record<number, string>>({})
  const [fayl, setFayl] = useState<File | null>(null)
  const [tayyor, setTayyor] = useState(tayyorBosh)
  const [tayyorOchiq, setTayyorOchiq] = useState(false)
  const [toast, setToast] = useState<{ t: string; bad?: boolean } | null>(null)
  const [pending, start] = useTransition()
  const oxiri = useRef<HTMLDivElement>(null)
  const oyna = useRef<HTMLDivElement>(null)
  const faylEl = useRef<HTMLInputElement>(null)
  const matnEl = useRef<HTMLTextAreaElement>(null)
  const joriy = useRef(id)
  const matn = id ? (qoralama[id] ?? '') : ''
  const setMatn = (v: string) => id && setQoralama((o) => ({ ...o, [id]: v }))

  const say = (t: string, bad?: boolean) => {
    setToast({ t, bad })
    window.setTimeout(() => setToast(null), xabarMuddati(t))
  }

  const yangila = useCallback(async () => {
    const kim = joriy.current
    try {
      const [r, c] = await Promise.all([
        fetch(`/api/suhbat?${new URLSearchParams({ tur, q })}`),
        kim ? fetch(`/api/suhbat/${kim}${document.visibilityState === 'visible' ? '?oqildi' : ''}`) : null,
      ])
      if (!r.ok) throw new Error()
      const j = (await r.json()) as { royxat: SuhbatQator[]; son: { yangi: number; kut: number } }
      const l = j.royxat.map((x) => (x.id === kim && document.visibilityState === 'visible' ? { ...x, yangi: 0 } : x))
      setSon(j.son)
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
  }, [tur, q])

  // varaq yoki qidiruv o‘zgarganda ro‘yxat boshidan boshlanadi va jami son qayta olinadi
  const birinchi = useRef(true)
  useEffect(() => {
    if (birinchi.current) {
      birinchi.current = false
      return
    }
    let bekor = false
    const k = window.setTimeout(async () => {
      const r = await yanaSuhbat(tur, q, 1).catch(() => null)
      if (r && !bekor) setJami(r.jami)
    }, q ? 300 : 0)
    return () => {
      bekor = true
      window.clearTimeout(k)
    }
  }, [tur, q])
  const saralash = (t: Saralash, matn: string) => {
    setTur(t)
    setQ(matn)
    setEski([])
    setSahifa(1)
  }
  const qatorlar = eski.length ? [...royxat, ...eski.filter((x) => !royxat.some((y) => y.id === x.id))] : royxat
  const yana = () =>
    start(async () => {
      const r = await yanaSuhbat(tur, q, sahifa + 1).catch(xato)
      if ('ok' in r) return say(r.message, true)
      setEski(r.qatorlar)
      setJami(r.jami)
      setSahifa(sahifa + 1)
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

  // yangi xabarda pastga tushiladi — faqat xodim suhbat oxirida turgan bo‘lsa
  const oxirgiId = s?.xabarlar.at(-1)?.id
  const suhbatId = s?.suhbat.id
  const korilgan = useRef<number | undefined>(undefined)
  useEffect(() => {
    const o = oyna.current
    if (!o) return
    const yangiSuhbat = korilgan.current !== suhbatId
    if (yangiSuhbat || o.scrollHeight - o.scrollTop - o.clientHeight < 260) oxiri.current?.scrollIntoView({ block: 'end' })
    korilgan.current = suhbatId
  }, [oxirgiId, suhbatId])

  const och = (n: number | null) => {
    joriy.current = n
    korilgan.current = undefined // ochilganda oxirgi xabarga tushiladi
    setId(n)
    setS(null)
    setFayl(null)
    setTayyorOchiq(false)
    window.history.replaceState(null, '', n ? `/boshqaruv/suhbatlar?id=${n}` : '/boshqaruv/suhbatlar')
  }

  const yubor = () => {
    if (!id || pending || (!matn.trim() && !fayl)) return
    const kimga = id
    const fd = new FormData()
    fd.set('id', String(kimga))
    fd.set('matn', matn)
    if (fayl) fd.set('fayl', fayl)
    start(async () => {
      const r = await javobYubor(fd).catch((e) => (xato(e).message === YANGILANDI ? xato(e) : { ok: false, message: 'Aloqa uzildi. Xabar yuborilgan-yuborilmaganini suhbatdan tekshiring.' }))
      if (r.ok) {
        setQoralama((o) => ({ ...o, [kimga]: '' }))
        setFayl(null)
        if (faylEl.current) faylEl.current.value = ''
      } else say(r.message, true)
      await yangila()
      oxiri.current?.scrollIntoView({ block: 'end' })
      matnEl.current?.focus()
    })
  }

  return (
    <div className={id ? 'content sx has-item' : 'content sx'}>
      <section className="card sx__list" aria-label="Suhbatlar">
        <nav className="seg" aria-label="Saralash">
          {TURLAR.map((t) => (
            <button key={t.v} type="button" className={tur === t.v && !q ? 'is-act' : undefined} onClick={() => saralash(t.v, '')}>
              {t.t}
              {(t.v === 'yangi' || t.v === 'kut') && son[t.v] > 0 && <em className={t.v === 'yangi' ? 'is-yangi' : undefined}>{son[t.v]}</em>}
            </button>
          ))}
        </nav>
        <label className="field-search">
          <Icon name="search" size={18} />
          <input type="search" value={q} onChange={(e) => saralash(tur, e.target.value)} placeholder="Ism, username, raqam yoki matn bo‘yicha qidirish" aria-label="Qidirish" />
        </label>
        {!ulangan && <p className="sx__ogoh">Bot hali ulanmagan. Sozlamalarga TG_CHAT_BOT_TOKEN qo‘shilgach, suhbatlar shu yerda ko‘rinadi.</p>}
        {!aloqa && <p className="sx__ogoh">Server bilan aloqa yo‘q. Qayta urinilmoqda.</p>}
        {qatorlar.length === 0 ? (
          <div className="empty-state">
            <Icon name="chat" size={32} />
            <b>{q ? 'Qidiruv bo‘yicha suhbat topilmadi' : tur === 'yangi' ? 'O‘qilmagan xabar yo‘q' : tur === 'kut' ? 'Javob kutayotgan suhbat yo‘q' : 'Suhbat yo‘q'}</b>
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
                      {r.yangi > 0 ? (
                        <em aria-label={`${r.yangi} ta o‘qilmagan xabar`}>{r.yangi}</em>
                      ) : r.kutmoqda ? (
                        <i className="sx__h is-kut">Javobsiz</i>
                      ) : (
                        r.kimdan === 'kengash' && (
                          <i className="sx__h">
                            <Icon name="check" size={13} />
                            Javob berilgan
                          </i>
                        )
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
              <button type="button" className="sx__orqa" onClick={() => och(null)} aria-label="Ro‘yxatga qaytish">
                <Icon name="chev" size={18} className="flip" />
              </button>
              <span className="ava">{harf(s.suhbat.kim)}</span>
              <div>
                <h2>{s.suhbat.kim}</h2>
                <p>
                  {s.suhbat.username && (
                    <a href={`https://t.me/${s.suhbat.username}`} target="_blank" rel="noopener noreferrer">
                      @{s.suhbat.username}
                    </a>
                  )}
                  <Link href={`/boshqaruv/shaxs/${s.suhbat.id}`} prefetch={false}>
                    Shaxs kartasi
                  </Link>
                  {s.suhbat.telefon && <a href={`tel:${s.suhbat.telefon.replace(/[^\d+]/g, '')}`}>{s.suhbat.telefon}</a>}
                </p>
              </div>
              <button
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
              </button>
            </header>
            {s.suhbat.kutmoqda && (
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
                    start(async () => {
                      const r = await yetakchigaYubor(s.suhbat.id).catch(xato)
                      say(r.message, !r.ok)
                      await yangila()
                    })
                  }
                >
                  Yetakchisiga yuborish
                </button>
                </span>
              </p>
            )}
            {s.boglangan.length > 0 && (
              <nav className="sx__arizalar" aria-label={`Arizalari: ${s.boglangan.length} ta`}>
                {s.boglangan.map((b) => (
                  <Link key={b.href} href={b.href}>
                    {b.t}
                  </Link>
                ))}
              </nav>
            )}

            <div className="sx__oyna" ref={oyna} role="log" aria-label="Xabarlar" tabIndex={0}>
              {s.xabarlar.map((x, i) => {
                const k = bugunSarlavha(new Date(x.vaqt))
                const yangiKun = i === 0 || bugunSarlavha(new Date(s.xabarlar[i - 1].vaqt)) !== k
                return (
                  <div key={x.id} className={`sx__x is-${x.dir}`}>
                    {yangiKun && <p className="sx__kun">{k}</p>}
                    <div className="sx__puf">
                      {x.dir === 'out' && <b>{x.by ? 'Kengash' : 'Bot, avtomatik'}</b>}
                      <Fayl x={x} />
                      {x.text && <p>{x.text}</p>}
                      <time dateTime={x.vaqt}>{soatDaqiqa(x.vaqt)}</time>
                    </div>
                  </div>
                )
              })}
              <div ref={oxiri} />
            </div>

            {s.suhbat.bloklangan ? (
              <p className="sx__ogoh">Foydalanuvchi botni bloklagan, unga xabar yuborib bo‘lmaydi.</p>
            ) : (
              <div className="sx__yoz">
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
                  maxLength={4000}
                  value={matn}
                  placeholder="Javob yozing"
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
                  <label className="btn btn-ghost btn-sm">
                    <Icon name="clip" size={16} />
                    Fayl
                    <input ref={faylEl} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.ppt,.pptx" onChange={(e) => setFayl(e.target.files?.[0] ?? null)} />
                  </label>
                  <button type="button" className="btn btn-ghost btn-sm" aria-expanded={tayyorOchiq} onClick={() => setTayyorOchiq((o) => !o)}>
                    <Icon name="list" size={16} />
                    Tayyor javoblar
                  </button>
                  <button type="button" className="btn btn-primary btn-sm" disabled={pending || (!matn.trim() && !fayl)} onClick={yubor} title="Ctrl + Enter">
                    <Icon name="send" size={16} />
                    {pending ? 'Yuborilmoqda…' : 'Yuborish'}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
      {toast && (
        <div className={toast.bad ? 'toast is-bad' : 'toast'} role="status">
          <Icon name={toast.bad ? 'alert' : 'check'} size={18} />
          {toast.t}
        </div>
      )}
    </div>
  )
}
