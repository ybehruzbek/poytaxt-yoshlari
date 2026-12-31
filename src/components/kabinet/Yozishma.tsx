'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'

import { elonSozla, kengashgaYoz, yetakchigaMurojaat, yetakchigaYoz } from '@/app/(frontend)/actions/kabinet-suhbat'
import type { Xabar } from '@/lib/kabinet/suhbat'
import { NET_ERR, safeCall } from '@/lib/net'

const soat = (v: string) => new Date(v).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tashkent' })
const kun = (v: string) => new Date(v).toLocaleDateString('ru', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Tashkent' })

/** Yozishma oynasi: yetakchi yoki Kengash bilan. Botdagi suhbat bilan bitta yozishma, yangi xabar 8 soniyada ko‘rinadi */
export function Yozishma({ kimga, suhbat, l, bosh, yopiq }: { kimga: 'yetakchi' | 'kengash'; suhbat?: number; l: Xabar[]; bosh: string; yopiq?: string }) {
  const router = useRouter()
  const oxir = useRef<HTMLDivElement>(null)
  const forma = useRef<HTMLFormElement>(null)
  const [xato, setXato] = useState('')
  const [fayl, setFayl] = useState('')
  const [pending, start] = useTransition()
  const soni = l.length
  useEffect(() => {
    oxir.current?.scrollIntoView({ block: 'nearest' })
  }, [soni])
  const oxirgi = l.at(-1)?.id ?? ''
  useEffect(() => {
    let holat: string | null = null
    const t = setInterval(async () => {
      if (document.visibilityState !== 'visible') return
      const r = await fetch(`/api/kabinet/suhbat?${new URLSearchParams({ kimga, ...(suhbat && { suhbat: String(suhbat) }) })}`).catch(() => null)
      // kabinetdan chiqilgan bo‘lsa, sahifa kirish oynasini ko‘rsatadi
      if (r?.status === 401) return router.refresh()
      if (!r?.ok) return
      const j = (await r.json().catch(() => null)) as { oxirgi: string; holat: string } | null
      if (!j) return
      if (j.oxirgi !== oxirgi || (holat !== null && holat !== j.holat)) router.refresh()
      holat = j.holat
    }, 8000)
    return () => clearInterval(t)
  }, [router, kimga, suhbat, oxirgi])
  const yubor = () => {
    const f = forma.current
    if (!f || pending) return
    const fd = new FormData(f)
    if (suhbat) fd.set('suhbat', String(suhbat))
    start(async () => {
      setXato('')
      const r = await safeCall(() => (kimga === 'yetakchi' ? yetakchigaYoz(fd) : kengashgaYoz(fd)), { ok: false, message: NET_ERR }, fd)
      if (!r.ok) return setXato(r.message)
      f.reset()
      setFayl('')
      router.refresh()
    })
  }
  return (
    <section className="kbn-k kbn-suh">
      <div className="kbn-yoz" tabIndex={0} role="log" aria-label="Yozishma">
        {!l.length && <p>{bosh}</p>}
        {l.map((x, i) => (
          <div key={x.id} className={x.tizim ? 'is-tizim' : x.men ? 'is-men' : undefined}>
            {kun(x.vaqt) !== (l[i - 1] && kun(l[i - 1].vaqt)) && <time>{kun(x.vaqt)}</time>}
            <div>
              {x.fayl && x.rasm ? (
                // eslint-disable-next-line @next/next/no-img-element -- maxfiy rasm, umumiy keshga tushmasin
                <a href={x.manzil} target="_blank" rel="noopener noreferrer"><img src={x.manzil} alt={x.fayl} data-asl="" loading="lazy" /></a>
              ) : x.fayl && x.ovoz ? (
                <audio controls preload="none" src={x.manzil} />
              ) : x.fayl ? (
                <a href={x.manzil} target="_blank" rel="noopener noreferrer" data-asl="">{x.fayl}</a>
              ) : null}
              {x.text && <p data-asl={x.tizim ? undefined : ''}>{x.text}</p>}
              {!x.tizim && <small>{soat(x.vaqt)}</small>}
            </div>
          </div>
        ))}
        <div ref={oxir} />
      </div>
      {xato && <p className="az-err" role="alert">{xato}</p>}
      {yopiq ? (
        <p className="az-izoh">{yopiq}</p>
      ) : (
        <form ref={forma} method="post" onSubmit={(e) => (e.preventDefault(), yubor())}>
          {fayl && <p className="kbn-tan">Biriktirildi: <span data-asl="">{fayl}</span></p>}
          <label className="kbn-dum" title="Fayl biriktirish">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M20 11.5 12 19.4a5 5 0 0 1-7.1-7.1l8.3-8.2a3.4 3.4 0 0 1 4.8 4.8l-8.2 8.1a1.7 1.7 0 0 1-2.4-2.4l7.4-7.3" /></svg>
            <input aria-label="Fayl biriktirish" type="file" name="fayl" accept="image/jpeg,image/png,image/webp,.pdf,.doc,.docx,.xls,.xlsx" onChange={(e) => setFayl(e.target.files?.[0]?.name ?? '')} />
          </label>
          <textarea name="matn" rows={1} maxLength={3000} placeholder="Xabar yozing" aria-label="Xabar" />
          <button type="submit" className="kbn-ket" disabled={pending} aria-label={pending ? 'Yuborilmoqda' : 'Yuborish'} title="Yuborish">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" /></svg>
          </button>
        </form>
      )}
    </section>
  )
}

/** Yetakchiga murojaat: turi va matni. Holati “Xabarlar” bo‘limida kuzatiladi */
export function YetakchiMurojaat({ orqaga }: { orqaga: string }) {
  const router = useRouter()
  const [xato, setXato] = useState('')
  const [pending, start] = useTransition()
  return (
    <form
      className="kbn-k kbn-mur"
      method="post"
      onSubmit={(e) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        start(async () => {
          setXato('')
          const r: Awaited<ReturnType<typeof yetakchigaMurojaat>> = await safeCall(() => yetakchigaMurojaat(fd), { ok: false, message: NET_ERR }, fd)
          if (!r.ok) return setXato(r.message)
          router.push(`${orqaga}/m${r.id}`)
        })
      }}
    >
      <fieldset>
        <legend>Murojaat turi</legend>
        {([['ariza', 'Ariza'], ['taklif', 'Taklif'], ['shikoyat', 'Shikoyat']] as const).map(([v, t]) => (
          <label key={v}><input type="radio" name="tur" value={v} required /> <span>{t}</span></label>
        ))}
      </fieldset>
      <label className="az-field">
        <span>Nima bo‘lgani va nima so‘rayotganingiz</span>
        <textarea name="matn" rows={5} minLength={15} maxLength={3000} required />
      </label>
      <p className="az-izoh">Telefon raqamingiz yetakchiga ko‘rinmaydi. Zarur bo‘lsa, murojaat Kengashga uzatiladi.</p>
      {xato && <p className="az-err" role="alert">{xato}</p>}
      <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? 'Yuborilmoqda…' : 'Yuborish'}</button>
    </form>
  )
}

/** Yetakchining e’lonlari kelsinmi: botdagi tugma bilan bitta sozlama */
export function ElonTugma({ on }: { on: boolean }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <label className="kbn-elon">
      <input type="checkbox" checked={on} disabled={pending} onChange={(e) => { const k = e.target.checked; start(async () => { await safeCall(() => elonSozla(k), { ok: false, message: NET_ERR }); router.refresh() }) }} />
      <span>Yetakchimning e’lonlari kelsin</span>
    </label>
  )
}
