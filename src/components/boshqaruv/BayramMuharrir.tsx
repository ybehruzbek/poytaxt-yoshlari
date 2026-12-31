'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

import { bayramOchir, bayramSaqla, fonYukla, joySaqla } from '@/lib/boshqaruv/bayram-actions'
import { type Guruh, GURUHLAR, type Joy } from '@/lib/tabrik/bayramlar'

import { SanaVaqt } from './form/Pickers'
import { useAmal } from './ReytingPanel'
import './tabriknoma.css'

const IZOH = 'Bayramingiz muborak bo‘lsin!\n\nTabriknomani Instagram Stories’ga joylab, @yoshlar.uzb sahifamizni belgilashingiz mumkin.'
type Asosiy = { t: string; dan: string; gacha: string; izoh: string }

/** Nomi, kunlari va rasm ostidagi matn; `v` bo‘lmasa, yangi bayram */
export function BayramShakli({ v, x }: { v?: string; x?: Asosiy }) {
  const router = useRouter()
  const { pending, xabar, bajar } = useAmal()
  const [s, setS] = useState<Asosiy>(x ?? { t: '', dan: '', gacha: '', izoh: IZOH })
  const [och, setOch] = useState(false)
  return (
    <form
      className="card xg__k tbk__f"
      onSubmit={(e) => {
        e.preventDefault()
        bajar(async () => {
          const r = await bayramSaqla(v ?? null, s)
          if (r.ok && !v && r.v) router.push(`/boshqaruv/tabriknoma?bayram=${r.v}`)
          return r
        })
      }}
    >
      <h2>{v ? 'Nomi, kunlari va matni' : 'Yangi bayram'}</h2>
      <label>Bayram nomi<input className="inp" value={s.t} maxLength={60} required placeholder="Navro‘z, 2027" onChange={(e) => setS({ ...s, t: e.target.value })} /></label>
      <div className="tbk__v">
        <div className="mayd"><span>Yuborish boshlanadigan kun</span><SanaVaqt value={s.dan} onChange={(d) => setS((o) => ({ ...o, dan: d, gacha: o.gacha && o.gacha >= d ? o.gacha : d }))} /></div>
        <div className="mayd"><span>Oxirgi kun</span><SanaVaqt value={s.gacha} onChange={(d) => setS((o) => ({ ...o, gacha: d }))} /></div>
      </div>
      <small>Shu kunlar orasida guvohnoma olgan yangi a’zolarga ham tabrik o‘zi boradi. Eng ko‘pi 20 kun.</small>
      <label>Rasm ostidagi matn<textarea className="inp" rows={4} maxLength={800} required value={s.izoh} onChange={(e) => setS({ ...s, izoh: e.target.value })} /></label>
      <div className="xg__amal">
        <button className="btn btn-primary btn-sm" disabled={pending}>{pending ? 'Saqlanmoqda…' : v ? 'Saqlash' : 'Qo‘shish va rasm yuklash'}</button>
        {v && !och && <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => setOch(true)}>Bayramni o‘chirish</button>}
      </div>
      {och && v && (
        <div className="xg__amal">
          <p>Bayram va rasmlari butunlay o‘chirilsinmi? Qaytarib bo‘lmaydi.</p>
          <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={() => bajar(async () => { const r = await bayramOchir(v); if (r.ok) router.push('/boshqaruv/tabriknoma'); return r }, () => setOch(false))}>Ha, o‘chirilsin</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOch(false)}>Yo‘q</button>
        </div>
      )}
      {xabar}
    </form>
  )
}

const ISMLAR = ['Odil Yusupovich', 'Muhammadyusuf Abdurahmonjon o‘g‘li', 'Zuhra Ali qizi']
export type FonHolati = { v: Guruh; fon: string; joy: Joy; qulf: boolean }

/** Bitta guruh: rasm yuklash va ism joyini rasmning o‘zida ko‘rib belgilash */
function GuruhFoni({ bayram, x }: { bayram: string; x: FonHolati }) {
  const g = GURUHLAR.find((y) => y.v === x.v)!
  const { pending, xabar, bajar } = useAmal()
  const [j, setJ] = useState<Joy>(x.joy)
  const [ism, setIsm] = useState(ISMLAR[0])
  const [manba, setManba] = useState('')
  const [kutmoqda, setKutmoqda] = useState(!!x.fon)
  const fayl = useRef<HTMLInputElement>(null)
  const surat = useRef<HTMLImageElement>(null)
  const ozgardi = JSON.stringify(j) !== JSON.stringify(x.joy)
  // namuna serverda chiziladi: odamlarga boradigani bilan bir xil. Surgichni surganda har qadamda emas, to‘xtaganda so‘raladi
  useEffect(() => {
    if (!x.fon) return
    const t = setTimeout(() => (setKutmoqda(true), setManba(`/api/tabrik/${bayram}/${x.v}?${new URLSearchParams({ joy: JSON.stringify(j), ism, f: x.fon })}`)), 250)
    return () => clearTimeout(t)
  }, [bayram, x.v, x.fon, j, ism])
  const yukla = (f?: File) => {
    if (!f) return
    const fd = new FormData()
    fd.set('bayram', bayram)
    fd.set('guruh', x.v)
    fd.set('fayl', f)
    bajar(() => (f.size > 10 * 1024 * 1024 ? Promise.resolve({ ok: false, message: 'Rasm hajmi 10 MB dan oshmasin.' }) : fonYukla(fd)))
  }
  const chek = (n: number, a: number, b: number) => Math.min(b, Math.max(a, Math.round(n)))
  const sur = (dx: number, dy: number) => setJ((o) => ({ ...o, x: chek(o.x + dx, 0, 1080), y: chek(o.y + dy, 60, 1900) }))
  return (
    <section className="card xg__k tbk__g">
      {x.fon ? (
        <button
          type="button"
          className={`tbk__r is-tanlov${kutmoqda ? ' is-kut' : ''}`}
          disabled={x.qulf}
          aria-label="Ism joyini belgilash: rasmda kerakli joyni bosing yoki strelkalar bilan suring"
          onClick={(e) => {
            const r = surat.current?.getBoundingClientRect()
            if (!r || !e.detail) return // klaviaturadan bosilgan
            setJ((o) => ({ ...o, x: chek(((e.clientX - r.left) / r.width) * 1080, 0, 1080), y: chek(((e.clientY - r.top) / r.height) * 1920, 60, 1900) }))
          }}
          onKeyDown={(e) => {
            const q = { ArrowUp: [0, -10], ArrowDown: [0, 10], ArrowLeft: [-10, 0], ArrowRight: [10, 0] }[e.key]
            if (q) (e.preventDefault(), sur(q[0], q[1]))
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {manba && <img ref={surat} src={manba} alt={`${g.t} uchun namuna`} onLoad={() => setKutmoqda(false)} onError={() => setKutmoqda(false)} />}
        </button>
      ) : (
        <button type="button" className="tbk__r is-yoq" disabled={pending} onClick={() => fayl.current?.click()}>{pending ? 'Yuklanmoqda…' : 'Rasm yuklash'}</button>
      )}
      <div className="tbk__m">
        <h2>{g.t}</h2>
        <input ref={fayl} type="file" hidden accept="image/jpeg,image/png,image/webp" aria-label={`${g.t} uchun rasm`} onChange={(e) => (yukla(e.target.files?.[0]), (e.target.value = ''))} />
        {!x.fon ? (
          <p>Tik rasm, 1080 × 1920, JPG, PNG yoki WEBP, 10 MB gacha. “Hurmatli …” yoziladigan joyni bo‘sh qoldiring: ismni tizim o‘zi yozadi.</p>
        ) : x.qulf ? (
          <p>Bu guruhga yuborish boshlangan, rasm va ism joyi endi o‘zgarmaydi.</p>
        ) : (
          <>
            <p>Rasmda ism turadigan joyni bosing. Namuna odamlarga boradigani bilan bir xil.</p>
            <div className="tbk__b">
              <label>Namuna ismi<select className="inp" value={ism} onChange={(e) => setIsm(e.target.value)}>{ISMLAR.map((i) => <option key={i}>{i}</option>)}</select></label>
              <label>Joylashuvi<select className="inp" value={j.ortada ? 'orta' : 'chap'} onChange={(e) => setJ({ ...j, ortada: e.target.value === 'orta' })}><option value="orta">Ism bosilgan joyning o‘rtasida</option><option value="chap">Ism bosilgan joydan boshlanadi</option></select></label>
              <label>Harf o‘lchami: {j.fs}<input type="range" min={28} max={120} value={j.fs} onChange={(e) => setJ({ ...j, fs: +e.target.value })} /></label>
              <label>Eng katta kengligi: {j.max}<input type="range" min={200} max={1080} step={10} value={j.max} onChange={(e) => setJ({ ...j, max: +e.target.value })} /></label>
              <label className="is-rang">Ism rangi<input type="color" value={j.rang} onChange={(e) => setJ({ ...j, rang: e.target.value })} /></label>
              <label className="is-rang">“Hurmatli” rangi<input type="color" value={j.kursiv ?? '#8a5c17'} onChange={(e) => setJ({ ...j, kursiv: e.target.value })} /></label>
            </div>
            <div className="xg__amal">
              <button type="button" className="btn btn-primary btn-sm" disabled={pending || !ozgardi} onClick={() => bajar(() => joySaqla(bayram, x.v, j))}>{ozgardi ? 'Ism joyini saqlash' : 'Saqlangan'}</button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => fayl.current?.click()}>{pending ? 'Bajarilmoqda…' : 'Rasmni almashtirish'}</button>
            </div>
          </>
        )}
        {xabar}
      </div>
    </section>
  )
}

export const BayramFonlari = ({ bayram, l }: { bayram: string; l: FonHolati[] }) => (
  <div className="xg tbk">
    {l.map((x) => <GuruhFoni key={`${x.v}-${x.fon}`} bayram={bayram} x={x} />)}
  </div>
)
