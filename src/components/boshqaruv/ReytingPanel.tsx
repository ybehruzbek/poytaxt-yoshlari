'use client'

import { useRouter } from 'next/navigation'
import { type ReactNode, useState, useTransition } from 'react'

import { bahoOzgartir, blokOl, davrniYakunla, etirozJavob, qaytaBahola, tashkilotBlok } from '@/lib/boshqaruv/reyting-actions'
import { type Baho, bahoJami, bahoTogri, MEZONLAR } from '@/lib/material/tur'
import { safeCall } from '@/lib/net'

type X = { ok: boolean; message: string }
const XATO: X = { ok: false, message: 'Aloqa uzildi. Qayta urinib ko‘ring.' }
export function useAmal() {
  const router = useRouter()
  const [x, setX] = useState<X | null>(null)
  const [pending, start] = useTransition()
  return {
    pending,
    ok: !!x?.ok,
    xabar: x && <p className={x.ok ? 'mtp__ok' : 'err'} role="status">{x.message}</p>,
    bajar: (f: () => Promise<X>, keyin?: () => void) =>
      start(async () => {
        const r = await safeCall(f, XATO)
        setX(r)
        if (r.ok) keyin?.()
        router.refresh()
      }),
  }
}

/** Beshta mezon bo‘yicha 1–5 */
export function Mezonlar({ baho, set }: { baho: Partial<Baho>; set: (b: Partial<Baho>) => void }) {
  return MEZONLAR.map(({ k, t }) => (
    <div key={k} className="mtp__b" role="radiogroup" aria-label={t}>
      <span>{t}</span>
      <span>{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={baho[k] === n} aria-label={`${t}: ${n}`} className={(baho[k] ?? 0) >= n ? 'on' : undefined} onClick={() => set({ ...baho, [k]: n })}>{n}</button>)}</span>
    </div>
  ))
}

export function Yakunlash({ kalit, nom }: { kalit: string; nom: string }) {
  const { pending, xabar, bajar } = useAmal()
  const [sora, setSora] = useState(false)
  return (
    <div className="mtp__t">
      {sora ? (
        <>
          <p>{nom} natijasi muhrlansinmi? Keyin u faqat e’tiroz orqali o‘zgaradi.</p>
          <button type="button" className="btn btn-sm btn-primary" disabled={pending} onClick={() => bajar(() => davrniYakunla(kalit), () => setSora(false))}>Ha, yakunlansin</button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setSora(false)}>Bekor qilish</button>
        </>
      ) : (
        <button type="button" className="btn btn-sm btn-primary" onClick={() => setSora(true)}>Davrni yakunlash</button>
      )}
      {xabar}
    </div>
  )
}

export function BlokForma({ place, blok }: { place: string; blok: { sabab: string; sana: string; by: string } | null }) {
  const { pending, xabar, bajar } = useAmal()
  const [ochiq, setOchiq] = useState(false)
  const [kun, setKun] = useState(7)
  const [sabab, setSabab] = useState('')
  return (
    <div className="mtp__f">
      {blok ? (
        <>
          <p className="mtp__og"><b>Material yuborish {blok.sana} gacha to‘xtatilgan.</b> Sababi: {blok.sabab} ({blok.by})</p>
          <button type="button" className="btn btn-sm btn-ghost" disabled={pending} onClick={() => bajar(() => blokOl(place))}>Blokni olish</button>
        </>
      ) : ochiq ? (
        <>
          <label className="lbl" htmlFor="bl-kun">Muddati</label>
          <select id="bl-kun" className="inp" value={kun} onChange={(e) => setKun(Number(e.target.value))}>{[3, 7, 14, 30].map((k) => <option key={k} value={k}>{k} kun</option>)}</select>
          <label className="lbl" htmlFor="bl-sabab">Sababi (tashkilotga yuboriladi)</label>
          <textarea id="bl-sabab" className="inp" rows={3} maxLength={500} value={sabab} onChange={(e) => setSabab(e.target.value)} />
          <small>Yangi material yuborilmaydi. E’lon qilinganlari saytda qoladi, muddat tugagach blok o‘zi ochiladi.</small>
          <div className="mtp__t">
            <button type="button" className="btn btn-sm btn-red" disabled={pending} onClick={() => bajar(() => tashkilotBlok(place, kun, sabab), () => setOchiq(false))}>Bloklash</button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setOchiq(false)}>Bekor qilish</button>
          </div>
        </>
      ) : (
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setOchiq(true)}>Vaqtincha bloklash</button>
      )}
      {xabar}
    </div>
  )
}

export function EtirozJavobi({ id }: { id: number }) {
  const { pending, xabar, bajar } = useAmal()
  const [matn, setMatn] = useState('')
  return (
    <div className="mtp__f">
      <textarea className="inp" rows={3} maxLength={1000} value={matn} placeholder="Javob va asosi (tashkilotga yuboriladi)" aria-label="E’tirozga javob" onChange={(e) => setMatn(e.target.value)} />
      <small>Baho xato bo‘lsa, avval material sahifasida bahoni o‘zgartiring, keyin e’tirozni qabul qiling: ball qayta hisoblanadi va pasaymaydi.</small>
      <div className="mtp__t">
        <button type="button" className="btn btn-sm btn-primary" disabled={pending} onClick={() => bajar(() => etirozJavob(id, true, matn))}>Qabul qilish</button>
        <button type="button" className="btn btn-sm btn-ghost" disabled={pending} onClick={() => bajar(() => etirozJavob(id, false, matn))}>Rad etish</button>
      </div>
      {xabar}
    </div>
  )
}

export function QaytaBaho({ id }: { id: number }) {
  const { pending, xabar, bajar, ok } = useAmal()
  const [baho, setBaho] = useState<Partial<Baho>>({})
  if (ok) return xabar
  return (
    <div className="mtp__f">
      <Mezonlar baho={baho} set={setBaho} />
      <button type="button" className="btn btn-sm btn-primary" disabled={pending || !bahoTogri(baho)} onClick={() => bajar(() => qaytaBahola(id, baho))}>Ikkinchi bahoni saqlash{bahoTogri(baho) ? `: ${bahoJami(baho)}` : ''}</button>
      {xabar}
    </div>
  )
}

export function BahoTuzat({ id, asl }: { id: number; asl: Baho }) {
  const { pending, xabar, bajar } = useAmal()
  const [ochiq, setOchiq] = useState(false)
  const [baho, setBaho] = useState<Partial<Baho>>(asl)
  const [izoh, setIzoh] = useState('')
  let ich: ReactNode = <button type="button" className="btn btn-sm btn-ghost" onClick={() => setOchiq(true)}>Bahoni qayta ko‘rish</button>
  if (ochiq)
    ich = (
      <>
        <Mezonlar baho={baho} set={setBaho} />
        <input className="inp" value={izoh} maxLength={500} placeholder="Nima uchun o‘zgardi" aria-label="Baho o‘zgarishi sababi" onChange={(e) => setIzoh(e.target.value)} />
        <div className="mtp__t">
          <button type="button" className="btn btn-sm btn-primary" disabled={pending || !bahoTogri(baho)} onClick={() => bajar(() => bahoOzgartir(id, baho, izoh), () => setOchiq(false))}>Saqlash{bahoTogri(baho) ? `: ${bahoJami(baho)}` : ''}</button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setOchiq(false)}>Bekor qilish</button>
        </div>
      </>
    )
  return <div className="mtp__f">{ich}{xabar}</div>
}

/** Taqqoslash uchun 2–4 ta tashkilot tanlanadi */
export function Tanlov({ hammasi, tanlangan, href }: { hammasi: string[]; tanlangan: string[]; href: string }) {
  const router = useRouter()
  const [v, setV] = useState('')
  const och = (l: string[]) => router.push(`${href}${l.map((x) => `&t=${encodeURIComponent(x)}`).join('')}`)
  return (
    <form className="mtp__t" onSubmit={(e) => {
      e.preventDefault()
      const x = hammasi.find((h) => h === v)
      if (!x || tanlangan.includes(x)) return
      setV('')
      och([...tanlangan, x].slice(-4))
    }}>
      {tanlangan.map((x) => <button key={x} type="button" className="chip-l on" onClick={() => och(tanlangan.filter((y) => y !== x))}>{x} ✕</button>)}
      {tanlangan.length < 4 && (
        <>
          <input className="inp ry-tan" list="ry-ott" value={v} placeholder={tanlangan.length ? 'Yana tashkilot qo‘shish' : 'Tashkilotni tanlang'} aria-label="Tashkilot" onChange={(e) => setV(e.target.value)} />
          <datalist id="ry-ott">{hammasi.map((x) => <option key={x} value={x} />)}</datalist>
          <button type="submit" className="btn btn-sm btn-ghost">Qo‘shish</button>
        </>
      )}
    </form>
  )
}

export const Chop = () => <button type="button" className="btn btn-ghost" onClick={() => window.print()}>Chop etish yoki PDF</button>
