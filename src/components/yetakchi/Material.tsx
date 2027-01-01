'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, useTransition } from 'react'

import { materialOch, materialOchir, materialQaytarOl, materialSaqla, materialYubor, rasmYukla, tuzatishSora } from '@/app/(yetakchi)/material-amallar'
import { Korinish, MaterialShakli, Royxat } from '@/components/material/Shakl'
import { type Mazmun, tekshiruv, type Tur, TURLAR } from '@/lib/material/tur'
import { NET_ERR, safeCall } from '@/lib/net'

type X = { ok: boolean; message: string; id?: number }
const XATO: X = { ok: false, message: NET_ERR }

export function YangiMaterial({ asos }: { asos: string }) {
  const router = useRouter()
  const [xato, setXato] = useState('')
  const [pending, start] = useTransition()
  return (
    <div className="mt-turlar">
      {TURLAR.map((t) => (
        <button key={t.v} type="button" disabled={pending} onClick={() => start(async () => {
          const r = await safeCall(() => materialOch(t.v), XATO)
          if (r.ok) router.push(`${asos}/materiallar/${r.id}`)
          else setXato(r.message)
        })}>
          <b>{t.t}</b>
          <span>{t.d}</span>
        </button>
      ))}
      {xato && <p className="yk-xato" role="alert">{xato}</p>}
    </div>
  )
}

type P = { id: number; tur: Tur; asl: Mazmun; org: string; asos: string; yetakchi: boolean; ochiriladi: boolean }
/** Material tayyorlash: yozilgani o‘zi saqlanadi, tekshiruv ro‘yxati yonida turadi */
export function MaterialTahrir({ id, tur, asl, org, asos, yetakchi, ochiriladi }: P) {
  const router = useRouter()
  const [m, setM] = useState(asl)
  const [saqlandi, setSaqlandi] = useState<'ha' | 'kut' | 'xato'>('ha')
  const [korinish, setKorinish] = useState(false)
  const [sora, setSora] = useState(false)
  const [x, setX] = useState<X | null>(null)
  const [pending, start] = useTransition()
  const oxirgi = useRef(m)
  const navbat = useRef<Promise<unknown>>(Promise.resolve())
  const kutmoqda = useRef(false)
  const saqla = useCallback(() => {
    const v = oxirgi.current
    kutmoqda.current = false
    navbat.current = navbat.current.then(async () => {
      const r = await safeCall(() => materialSaqla(id, v), XATO)
      if (oxirgi.current === v) setSaqlandi(r.ok ? 'ha' : 'xato')
      if (!r.ok) setX(r)
    })
    return navbat.current
  }, [id])
  const ozgardi = (v: Mazmun) => {
    oxirgi.current = v
    kutmoqda.current = true
    setM(v)
    setSaqlandi('kut')
    setX(null)
  }
  useEffect(() => {
    if (saqlandi !== 'kut') return
    const t = setTimeout(() => void saqla(), 1500)
    return () => clearTimeout(t)
  }, [m, saqlandi, saqla])
  // yozib bo‘lib, darhol boshqa bo‘limga o‘tilsa ham oxirgi o‘zgarish saqlanadi
  useEffect(() => () => {
    if (kutmoqda.current) void saqla()
  }, [saqla])
  // saqlanmagan matn bilan oyna yopilmasin
  useEffect(() => {
    if (saqlandi === 'ha') return
    const f = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', f)
    return () => window.removeEventListener('beforeunload', f)
  }, [saqlandi])
  const yetishmaydi = tekshiruv(tur, m).filter((t) => t.shart && !t.ok).length
  const bajar = (f: () => Promise<X>, keyin?: () => void) =>
    start(async () => {
      if (kutmoqda.current) await saqla()
      await navbat.current
      const r = await safeCall(f, XATO)
      setX(r)
      if (!r.ok) return
      setSaqlandi('ha')
      if (keyin) keyin()
      else router.refresh()
    })
  return (
    <div className="mt-gr">
      <section className="yk-k">
        <div className="mt-ust">
          <span role="status">{saqlandi === 'ha' ? 'Qoralama saqlangan' : saqlandi === 'kut' ? 'Saqlanmoqda…' : 'Saqlanmadi'}</span>
          <button type="button" className="yk-hav" onClick={() => setKorinish(!korinish)}>{korinish ? 'Tahrirga qaytish' : 'Saytdagi ko‘rinishi'}</button>
        </div>
        {korinish ? <Korinish tur={tur} m={m} org={org} /> : <MaterialShakli tur={tur} m={m} set={ozgardi} yukla={(fd) => safeCall(() => rasmYukla(fd), XATO, fd)} tasdiq />}
      </section>
      <aside className="mt-yon">
        <section className="yk-k">
          <h2>Yuborishdan oldin</h2>
          <Royxat tur={tur} m={m} />
          <button type="button" className="yk-t" disabled={pending || yetishmaydi > 0} onClick={() => bajar(() => materialYubor(id, oxirgi.current))}>{pending ? 'Yuborilmoqda…' : yetakchi ? 'Tasdiqlash uchun yuborish' : 'Yetakchiga ko‘rsatish'}</button>
          {yetishmaydi > 0 && <small>{`Belgilangan ${yetishmaydi} ta band to‘ldirilgach, yuborish mumkin bo‘ladi.`}</small>}
          {x && <p className={x.ok ? 'yk-ok' : 'yk-xato'} role="status">{x.message}</p>}
        </section>
        {ochiriladi && (
          <section className="yk-k">
            {sora ? (
              <div className="yk-tasdiq">
                <p>Qoralama o‘chirilsinmi? Uni qaytarib bo‘lmaydi.</p>
                <button type="button" className="yk-t is-kich" disabled={pending} onClick={() => bajar(() => materialOchir(id), () => router.push(`${asos}/materiallar`))}>Ha, o‘chirilsin</button>
                <button type="button" className="yk-t is-oq is-kich" onClick={() => setSora(false)}>Bekor qilish</button>
              </div>
            ) : (
              <button type="button" className="yk-hav" onClick={() => setSora(true)}>Qoralamani o‘chirish</button>
            )}
          </section>
        )}
      </aside>
    </div>
  )
}

export function QaytarOl({ id }: { id: number }) {
  const router = useRouter()
  const [xato, setXato] = useState('')
  const [pending, start] = useTransition()
  return (
    <>
      <button type="button" className="yk-t is-oq" disabled={pending} onClick={() => start(async () => {
        const r = await safeCall(() => materialQaytarOl(id), XATO)
        if (!r.ok) setXato(r.message)
        router.refresh()
      })}>Qaytarib olish</button>
      {xato && <p className="yk-xato" role="alert">{xato}</p>}
    </>
  )
}

export function TuzatishSorovi({ id }: { id: number }) {
  const router = useRouter()
  const [matn, setMatn] = useState('')
  const [x, setX] = useState<X | null>(null)
  const [pending, start] = useTransition()
  return (
    <form className="yk-f" method="post" onSubmit={(e) => {
      e.preventDefault()
      start(async () => {
        const r = await safeCall(() => tuzatishSora(id, matn), XATO)
        setX(r)
        if (r.ok) setMatn('')
        router.refresh()
      })
    }}>
      <label htmlFor="mt-tuz">Xato topdingizmi? Nimani tuzatish kerakligini yozing</label>
      <textarea id="mt-tuz" rows={2} maxLength={500} value={matn} onChange={(e) => setMatn(e.target.value)} />
      <button type="submit" className="yk-t is-oq is-kich" disabled={pending}>Tuzatishni so‘rash</button>
      {x && <p className={x.ok ? 'yk-ok' : 'yk-xato'} role="status">{x.message}</p>}
    </form>
  )
}
