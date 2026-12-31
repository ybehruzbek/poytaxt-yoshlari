'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'

import { anketaQaytar, anketaSaqla, anketaYubor } from '@/app/(frontend)/actions/anketa'
import type { AnketaHolati } from '@/lib/anketa/baza'
import { type Javoblar, KIM, korinadi, type Maydon as M, QADAMLAR, ROZILIKLAR, type Qadam } from '@/lib/anketa/maydonlar'
import { type Odam, xatolar } from '@/lib/anketa/tekshiruv'
import { NET_ERR, safeCall } from '@/lib/net'

import { Maydon } from './Maydon'
import './anketa.css'

type P = {
  ism: string
  raqam: string
  surat: string | null
  /** a’zolik arizasidagi ma’lumot: qayta so‘ralmaydi */
  bor: [string, string][]
  tuzatish: string
  kabinet: string
  odam: Odam
  /** qadamlarning kaliti: savollarda funksiyalar bor, server ularni uzata olmaydi */
  qadamlar: string[]
  h: AnketaHolati
  toliq: string | null
  voyagaYetmagan: boolean
}

const BELGI: Record<string, [string, string]> = {
  hujjat: ['#ffe7dc', 'M3 6h18v12H3zM7 15c0-3 5-3 5 0M9.500 10.600a1.300 1.300 0 1 0 0-.1M15 10h3M15 14h3'],
  manzil: ['#e1eeff', 'M4 11l8-7 8 7v9h-5v-6H9v6H4z'],
  talim: ['#fff0c4', 'M12 6c-2-2-5-2-8-1v14c3-1 6-1 8 1 2-2 5-2 8-1V5c-3-1-6-1-8 1zM12 6v14'],
  bilim: ['#dff2e8', 'm12 4 2.500 5 5.500.8-4 3.900 1 5.500-5-2.600-5 2.600 1-5.500-4-3.900 5.500-.8z'],
  yutuq: ['#e4f3f6', 'M8 4h8v6a4 4 0 0 1-8 0zM8 6H4c0 4 2 5 4 5M16 6h4c0 4-2 5-4 5M12 14v4M8 20h8'],
  maqsad: ['#ffe1e4', 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17M12 16.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9'],
  loyiha: ['#dff2e8', 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900V15h7v-1.100A6 6 0 0 0 12 3z'],
  peshqadam: ['#fff0c4', 'M6 21V4h12l-3 4 3 4H6'],
  rozilik: ['#efe6fb', 'M12 20S4 15 4 9.500A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.500C20 15 12 20 12 20z'],
}
const Ikon = ({ d, s = 24 }: { d: string; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)
const TOLDIRING = 'Belgilangan maydonlarni to‘ldiring.'
const BELGILANDI = 'M5 12l5 5 9-10'
const QULF = 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3'

const OTA: M[] = [
  { k: 'otaIsm', t: 'Ota-onangiz yoki vasiyingizning familiyasi va ismi', tur: 'matn', max: 120 },
  { k: 'otaKim', t: 'Kimingiz', tur: 'tanlov', l: KIM },
  { k: 'otaTel', t: 'Telefoni', tur: 'telefon', ph: '+998 90 123 45 67' },
]

export function Anketa({ qadamlar: kalitlar, ...qolgani }: P) {
  const p = { ...qolgani, qadamlar: QADAMLAR.filter((x): x is Qadam => kalitlar.includes(x.k)) }
  const router = useRouter()
  const [q, setQ] = useState(-1)
  const [korish, setKorish] = useState(!!p.toliq)
  const [tugadi, setTugadi] = useState<string | null>(null)
  const [j, setJ] = useState<Javoblar>(p.h.javoblar)
  const [tayyor, setTayyor] = useState(() => new Set(p.h.tayyor))
  const [ota, setOta] = useState<Javoblar>({})
  const [otaFayl, setOtaFayl] = useState<File | null>(null)
  const [rozi, setRozi] = useState<Record<string, boolean>>({})
  const [xato, setXato] = useState<Record<string, string>>({})
  const [xabar, setXabar] = useState('')
  const [saqlash, setSaqlash] = useState<'' | 'bor' | 'yoq'>('')
  const [pending, start] = useTransition()
  const bosh = useRef<HTMLDivElement>(null)
  const navbat = useRef<Promise<unknown>>(Promise.resolve())
  const taymer = useRef(0)
  const saqlangan = new Set(p.h.saqlangan)
  const oxirgi = p.qadamlar.length - 1

  // yozilgani o‘zi saqlanadi; so‘rovlar navbat bilan ketadi, eskisi yangisini bosib ketmaydi
  const saqla = (x: Javoblar) => {
    window.clearTimeout(taymer.current)
    navbat.current = navbat.current.then(() => safeCall(() => anketaSaqla(x), { ok: false, message: NET_ERR })).then((r) => setSaqlash(r.ok ? 'bor' : 'yoq'))
    return navbat.current
  }
  useEffect(() => () => window.clearTimeout(taymer.current), [])
  const qoy = (m: M, v: Javoblar[string]) => {
    const x = { ...j, [m.k]: v }
    if (m.k === 'viloyat') delete x.tuman // boshqa viloyatning tumani qolmaydi
    setJ(x)
    setSaqlash('')
    if (tayyor.has(m.k)) setTayyor((s) => new Set([...s].filter((y) => y !== m.k)))
    if (xato[m.k]) setXato(({ [m.k]: _, ...qolgan }) => qolgan)
    window.clearTimeout(taymer.current)
    taymer.current = window.setTimeout(() => void saqla(x), 1200)
  }
  const ot = (n: number) => {
    setQ(n)
    setXabar('')
    requestAnimationFrame(() => {
      bosh.current?.scrollIntoView({ block: 'start' })
      bosh.current?.focus({ preventScroll: true })
    })
  }
  const xatogaOt = (e: Record<string, string>) => {
    setXato(e)
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(`[data-maydon="${Object.keys(e)[0]}"]`)
      el?.scrollIntoView({ block: 'center' })
      el?.querySelector<HTMLElement>('input, select, textarea, button')?.focus({ preventScroll: true })
    })
  }
  const keyingi = () => {
    const e = xatolar([p.qadamlar[q]], j, p.odam, saqlangan)
    if (Object.keys(e).length) {
      setXabar(TOLDIRING)
      return xatogaOt(e)
    }
    setXato({})
    void saqla(j)
    ot(q + 1)
  }
  const yubor = () =>
    start(async () => {
      const e = xatolar([p.qadamlar[q]], j, p.odam, saqlangan)
      for (const r of ROZILIKLAR) if (!rozi[r.k]) e[r.k] = 'Davom etish uchun belgilang.'
      if (Object.keys(e).length) {
        setXabar(TOLDIRING)
        return xatogaOt(e)
      }
      window.clearTimeout(taymer.current)
      await navbat.current
      const fd = new FormData()
      fd.set('javoblar', JSON.stringify(j))
      for (const r of ROZILIKLAR) fd.set(r.k, 'on')
      for (const [k, v] of Object.entries(ota)) if (typeof v === 'string') fd.set(k, v)
      if (otaFayl) fd.set('otaFayl', otaFayl)
      const r = await safeCall(() => anketaYubor(fd), { ok: false, message: NET_ERR } as Awaited<ReturnType<typeof anketaYubor>>, fd)
      if (r.ok) {
        setTugadi(r.message)
        ot(-1)
        return router.refresh()
      }
      setXabar(r.message)
      if (!r.xatolar) return
      // xato avvalgi qadamda bo‘lsa, o‘sha qadam ochiladi
      const n = p.qadamlar.findIndex((x) => x.b.some((b) => b.m.some((m) => r.xatolar![m.k])))
      if (n >= 0 && n !== q) setQ(n)
      xatogaOt(r.xatolar)
    })

  const maydon = (m: M, jv = j, on = qoy) => <Maydon key={`${m.k}-${m.k === 'tuman' ? String(jv.viloyat ?? '') : ''}`} m={m} j={jv} qoy={(v) => on(m, v)} xato={xato[m.k]} tayyor={tayyor.has(m.k)} saqlangan={saqlangan.has(m.k)} yil={Number(p.odam.bugun.slice(0, 4))} />

  if (tugadi)
    return (
      <div className="ank" ref={bosh} tabIndex={-1}>
        <section className="kbn-k ank-tugadi" role="status">
          <span>
            <Ikon d={BELGILANDI} s={40} />
          </span>
          <h2>Anketa qabul qilindi</h2>
          <p>{tugadi}</p>
        </section>
        <section className="kbn-k">
          <h3>Keyin nima bo‘ladi</h3>
          <p>Yo‘nalish va ko‘nikmangizga mos tadbir, trening va loyihalarga taklif keladi. Ma’lumotingiz o‘zgarsa, shu yerda tuzatasiz.</p>
        </section>
        <Link className="btn btn-primary" href={p.kabinet}>
          Kabinetga o‘tish
        </Link>
      </div>
    )
  if (korish) return <Korish p={p} tahrir={() => setKorish(false)} />
  if (q < 0)
    return (
      <div className="ank" ref={bosh} tabIndex={-1}>
        <section className="kbn-k ank-kim">
          {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
          {p.surat ? <img src={p.surat} alt="" /> : <i aria-hidden="true">{[...p.ism][0]}</i>}
          <div>
            <h2>{p.ism}</h2>
            <p>A’zolik guvohnomasi {p.raqam}</p>
          </div>
        </section>
        <section className="kbn-k">
          <h3>Bu ma’lumotlaringiz bizda bor</h3>
          <dl className="ank-bor">
            {p.bor.map(([t, v]) => (
              <div key={t}>
                <dt>{t}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <Link className="kbn-kich" href={p.tuzatish}>
            O‘zgargan, tuzataman
          </Link>
        </section>
        {tayyor.size > 0 && (
          <p className="ank-izoh">
            <Ikon d={BELGILANDI} s={20} />
            <span>Avvalgi arizalaringizdagi ma’lumotlar yashil maydonlarda tayyor turibdi. Tekshiring, o‘zgargan bo‘lsa, tuzating.</span>
          </p>
        )}
        <p className="ank-izoh">
          <Ikon d={QULF} s={20} />
          <span>{p.qadamlar.length} qadam. Yozganingiz o‘zi saqlanib boradi, keyin davom ettirsangiz ham bo‘ladi. Pasport ma’lumotlari shifrlangan holda saqlanadi.</span>
        </p>
        <button type="button" className="btn btn-primary" onClick={() => ot(0)}>
          To‘g‘ri, boshlaymiz
        </button>
      </div>
    )

  const x = p.qadamlar[q]
  const [rang, d] = BELGI[x.k]
  return (
    <div className="ank" ref={bosh} tabIndex={-1}>
      <div className="ank-yol" role="img" aria-label={`${q + 1}-qadam, jami ${p.qadamlar.length} ta`} style={{ gridTemplateColumns: `repeat(${p.qadamlar.length}, 1fr)` }}>
        {p.qadamlar.map((y, i) => (
          <i key={y.k} className={i <= q ? 'on' : undefined} />
        ))}
      </div>
      <header className="ank-bosh">
        <i style={{ background: rang }}>
          <Ikon d={d} />
        </i>
        <div>
          <h2>
            {q + 1}. {x.t}
          </h2>
          <p>{x.izoh}</p>
        </div>
      </header>
      {x.b.map((b, i) => {
        const l = b.m.filter((m) => korinadi(m, j))
        return (
          l.length > 0 && (
            <section key={b.t ?? i} className="kbn-k ank-b">
              {b.t && <h3>{b.t}</h3>}
              <div className="ank-g">{l.map((m) => maydon(m))}</div>
            </section>
          )
        )
      })}
      {q === oxirgi && p.voyagaYetmagan && (
        <section className="kbn-k ank-b">
          <h3>Ota-onangiz yoki vasiyingiz roziligi</h3>
          <p>Siz 18 yoshga to‘lmagansiz, shu sababli anketa ota-onangiz yoki vasiyingizning yozma roziligi bilan qabul qilinadi.</p>
          {p.h.otaBor && !otaFayl ? <p className="az-korinish">Rozilik avval biriktirilgan.</p> : null}
          <div className="ank-g">
            {OTA.map((m) =>
              maydon(m, ota, (y, v) => {
                setOta({ ...ota, [y.k]: v })
                if (xato[y.k]) setXato(({ [y.k]: _, ...qolgan }) => qolgan)
              }),
            )}
          </div>
          <a className="kbn-kich" href="/hujjatlar/ota-ona-roziligi.pdf" download>
            Rozilik namunasini yuklab olish
          </a>
          <div data-maydon="otaFayl">
            <label className={otaFayl ? 'az-yukla is-bor kbn-fayl' : 'az-yukla kbn-fayl'}>
              <span>
                <b>{otaFayl?.name ?? 'Imzolangan rozilikni biriktirish'}</b>
                <small>Surati yoki skani: JPG, PNG, WEBP, PDF, 4 MB gacha</small>
              </span>
              <input type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={(e) => (setOtaFayl(e.target.files?.[0] ?? null), setXato(({ otaFayl: _, ...qolgan }) => qolgan))} />
            </label>
            {xato.otaFayl && <small className="az-err">{xato.otaFayl}</small>}
          </div>
        </section>
      )}
      {q === oxirgi && (
        <section className="kbn-k ank-b">
          <h3>Rozilik</h3>
          {ROZILIKLAR.map((r) => (
            <div key={r.k} data-maydon={r.k}>
              <label className="az-check">
                <input type="checkbox" checked={!!rozi[r.k]} aria-invalid={xato[r.k] ? true : undefined} onChange={(e) => (setRozi({ ...rozi, [r.k]: e.target.checked }), setXato(({ [r.k]: _, ...qolgan }) => qolgan))} />
                <span>{r.t}</span>
              </label>
              {xato[r.k] && <small className="az-err">{xato[r.k]}</small>}
            </div>
          ))}
          <p>Ma’lumot roziligingizsiz boshqa tashkilot yoki shaxsga berilmaydi. Rozilikni shu yerda qaytarib olish mumkin.</p>
        </section>
      )}
      {xabar && (xabar !== TOLDIRING || Object.keys(xato).length > 0) && (
        <p className="az-msg" role="alert">
          {xabar}
        </p>
      )}
      <div className="ank-past">
        <button type="button" className="btn btn-ghost" disabled={pending} onClick={() => ot(q - 1)}>
          Ortga
        </button>
        {q < oxirgi ? (
          <button type="button" className="btn btn-primary" onClick={keyingi}>
            Davom etish
          </button>
        ) : (
          <button type="button" className="btn btn-primary" disabled={pending} onClick={yubor}>
            {pending ? 'Yuborilmoqda…' : 'Yuborish'}
          </button>
        )}
        <small role="status">{saqlash === 'bor' ? 'Saqlandi' : saqlash === 'yoq' ? 'Saqlanmadi, internetni tekshiring' : ''}</small>
      </div>
    </div>
  )
}

/** Topshirilgan anketa: odam o‘z ma’lumotini ko‘radi, tahrirlaydi yoki roziligini qaytarib oladi */
function Korish({ p, tahrir }: { p: Pick<P, 'h' | 'toliq' | 'kabinet'>; tahrir: () => void }) {
  const router = useRouter()
  const [sora, setSora] = useState(false)
  const [xabar, setXabar] = useState('')
  const [pending, start] = useTransition()
  const j = p.h.javoblar
  return (
    <div className="ank">
      <section className="kbn-k">
        <h3>Anketangiz to‘liq</h3>
        <p>Oxirgi marta yangilangan: {p.toliq}. Ma’lumotingiz o‘zgarsa, tuzating.</p>
        <button type="button" className="btn btn-primary ank-tah" onClick={tahrir}>
          Tahrirlash
        </button>
      </section>
      {QADAMLAR.map((x) => {
        const l = x.b.flatMap((b) => b.m).filter((m) => (j[m.k] !== undefined || p.h.saqlangan.includes(m.k)) && korinadi(m, j))
        return (
          l.length > 0 && (
            <section key={x.k} className="kbn-k">
              <h3>{x.t}</h3>
              <dl className="ank-bor">
                {l.map((m) => (
                  <div key={m.k}>
                    <dt>{m.t}</dt>
                    <dd>{j[m.k] === undefined ? '••••••' : Array.isArray(j[m.k]) ? (j[m.k] as string[]).join(', ') : j[m.k]}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )
        )
      })}
      <section className="kbn-k">
        <h3>Rozilikni qaytarib olish</h3>
        <p>Anketangiz butunlay o‘chiriladi, a’zolik bosqichingiz “A’zo”ga qaytadi. A’zoligingiz o‘zgarmaydi.</p>
        {xabar && (
          <p className="az-msg" role="alert">
            {xabar}
          </p>
        )}
        {sora ? (
          <div className="kbn-nlar">
            <button
              type="button"
              className="kbn-kich"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await safeCall(() => anketaQaytar(), { ok: false, message: NET_ERR })
                  if (r.ok) router.replace(p.kabinet)
                  else setXabar(r.message)
                })
              }
            >
              Ha, anketam o‘chirilsin
            </button>
            <button type="button" className="kbn-kich" disabled={pending} onClick={() => setSora(false)}>
              Yo‘q
            </button>
          </div>
        ) : (
          <button type="button" className="kbn-kich" onClick={() => setSora(true)}>
            Rozilikni qaytarib olaman
          </button>
        )}
      </section>
    </div>
  )
}
