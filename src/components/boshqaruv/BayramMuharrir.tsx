'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

import { bayramOchir, bayramSaqla, fonYukla, joyHammaga, joySaqla } from '@/lib/boshqaruv/bayram-actions'
import { type Guruh, GURUHLAR, KIMGA, type Kimga, MAYDON, MUROJAAT, NAMUNALAR, SHRIFT, type Shrift, type Yozuv, YOZUV, YOZUV_MAX } from '@/lib/tabrik/bayramlar'
import { tayyorTol, yaqinlari } from '@/lib/tabrik/tayyor'

import { SanaVaqt } from './form/Pickers'
import { useAmal } from './ReytingPanel'
import './tabriknoma.css'

const IZOH = 'Bayramingiz muborak bo‘lsin!\n\nTabriknomani Instagram Stories’ga joylab, @yoshlar.uzb sahifamizni belgilashingiz mumkin.'
type Asosiy = { t: string; dan: string; gacha: string; izoh: string; kimga: Kimga }
const BOSH: Asosiy = { t: '', dan: '', gacha: '', izoh: IZOH, kimga: 'hamma' }
const nuqtali = (s: string) => s.split('-').reverse().join('.')

/** Nomi, kunlari, kimga borishi va rasm ostidagi matn; `v` bo‘lmasa, yangi bayram: tayyor ro‘yxatdan tanlansa, hammasi o‘zi to‘ladi */
export function BayramShakli({ v, x, bugun }: { v?: string; x?: Asosiy; bugun: string }) {
  const router = useRouter()
  const { pending, xabar, bajar } = useAmal()
  const [s, setS] = useState<Asosiy>(x ?? BOSH)
  const [tanlov, setTanlov] = useState('')
  const [och, setOch] = useState(false)
  return (
    <form
      className="card xg__k tbk__f"
      onSubmit={(e) => {
        e.preventDefault()
        bajar(async () => {
          const r = await bayramSaqla(v ?? null, s)
          if (r.ok && !v && r.v) router.push(`/boshqaruv/tabriknoma?bayram=${r.v}&bolim=tahrir`)
          return r
        })
      }}
    >
      {!v && (
        <>
          <h2>1. Bayramni tanlang</h2>
          <div className="tbk__ty" role="group" aria-label="Tayyor bayramlar">
            {yaqinlari(bugun).map((q) => {
              const y = tayyorTol(q, bugun)
              return (
                <button key={q.k} type="button" aria-pressed={tanlov === q.k} onClick={() => (setTanlov(q.k), setS(y))}>
                  <b>{q.t}</b>
                  <small>{y.dan ? nuqtali(y.dan) : 'Sanasini o‘zingiz tanlaysiz'}{q.kimga !== 'hamma' && `. ${KIMGA[q.kimga]}`}</small>
                </button>
              )
            })}
            <button type="button" aria-pressed={tanlov === 'boshqa'} onClick={() => (setTanlov('boshqa'), setS(BOSH))}>
              <b>Boshqa bayram</b>
              <small>Nomini o‘zingiz yozasiz</small>
            </button>
          </div>
        </>
      )}
      {(v || tanlov) && (
        <>
          <h2>{v ? 'Nomi, kunlari va matni' : '2. Tekshirib, saqlang'}</h2>
          <label>Bayram nomi<input className="inp" value={s.t} maxLength={60} required placeholder="Navro‘z, 2027" onChange={(e) => setS({ ...s, t: e.target.value })} /></label>
          <div className="tbk__v">
            <div className="mayd"><span>Yuborish boshlanadigan kun</span><SanaVaqt value={s.dan} onChange={(d) => setS((o) => ({ ...o, dan: d, gacha: o.gacha && o.gacha >= d ? o.gacha : d }))} /></div>
            <div className="mayd"><span>Oxirgi kun</span><SanaVaqt value={s.gacha} onChange={(d) => setS((o) => ({ ...o, gacha: d }))} /></div>
            <label>Kimga<select className="inp" value={s.kimga} onChange={(e) => setS({ ...s, kimga: e.target.value as Kimga })}>{Object.entries(KIMGA).map(([q, t]) => <option key={q} value={q}>{t}</option>)}</select></label>
          </div>
          <small>Shu kunlar orasida guvohnoma olgan yangi a’zolarga ham tabrik o‘zi boradi. Eng ko‘pi 20 kun.</small>
          <label>Rasm ostidagi matn<textarea className="inp" rows={4} maxLength={800} required value={s.izoh} onChange={(e) => setS({ ...s, izoh: e.target.value })} /></label>
          <div className="xg__amal">
            <button className="btn btn-primary btn-sm" disabled={pending}>{pending ? 'Saqlanmoqda…' : v ? 'Saqlash' : 'Saqlab, rasm yuklashga o‘tish'}</button>
            {v && !och && <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => setOch(true)}>Bayramni o‘chirish</button>}
          </div>
        </>
      )}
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

const TURLAR = [
  ['Hurmatli, ismi va otasining ismi', MUROJAAT],
  ['Hurmatli va ismi', '*Hurmatli* {ism}!'],
  ['To‘liq F.I.Sh.', '{familiya} {ism} {ota}'],
  ['Tashkiloti', '{tashkilot}'],
  ['Guvohnoma raqami', '№ {raqam}'],
] as const
export type FonHolati = { v: Guruh; fon: string; joy: Yozuv[]; qulf: boolean }
type Amal = Pick<ReturnType<typeof useAmal>, 'pending' | 'bajar'>
const MB10 = 10 * 1024 * 1024
const yuklash = (bayram: string, guruh: Guruh, f: File) => {
  if (f.size > MB10) return Promise.resolve({ ok: false, message: 'Rasm hajmi 10 MB dan oshmasin.' })
  const fd = new FormData()
  fd.set('bayram', bayram)
  fd.set('guruh', guruh)
  fd.set('fayl', f)
  return fonYukla(fd)
}
const chek = (n: number, a: number, b: number) => Math.min(b, Math.max(a, Math.round(n)))

/** Bitta guruh: rasm va undagi yozuvlar. Yozuv joyi rasmning o‘zida bosib yoki sudrab belgilanadi */
function GuruhFoni({ bayram, x, boshqalar, pending, bajar, xabar }: Amal & { bayram: string; x: FonHolati; /** rasmi bor boshqa ochiq guruhlar soni */ boshqalar: number; xabar: React.ReactNode }) {
  const g = GURUHLAR.find((y) => y.v === x.v)!
  const [l, setL] = useState<Yozuv[]>(x.joy)
  const [n, setN] = useState(0)
  const [odam, setOdam] = useState(0)
  const [manba, setManba] = useState('')
  const [kutmoqda, setKutmoqda] = useState(!!x.fon)
  const [sudralmoqda, setSudralmoqda] = useState(false)
  const fayl = useRef<HTMLInputElement>(null)
  const surat = useRef<HTMLImageElement>(null)
  const j = l[Math.min(n, l.length - 1)]
  const set = (o: Partial<Yozuv>) => setL((q) => q.map((y, i) => (i === Math.min(n, q.length - 1) ? { ...y, ...o } : y)))
  const ozgardi = JSON.stringify(l) !== JSON.stringify(x.joy)
  // namuna serverda chiziladi: odamlarga boradigani bilan bir xil. Sudrayotganda har qadamda emas, to‘xtaganda so‘raladi
  useEffect(() => {
    if (!x.fon || sudralmoqda) return
    const t = setTimeout(() => (setKutmoqda(true), setManba(`/api/tabrik/${bayram}/${x.v}?${new URLSearchParams({ joy: JSON.stringify(l), n: String(odam), f: x.fon })}`)), 250)
    return () => clearTimeout(t)
  }, [bayram, x.v, x.fon, l, odam, sudralmoqda])
  const yukla = (f?: File) => f && bajar(() => yuklash(bayram, x.v, f))
  const joyga = (e: { clientX: number; clientY: number }) => {
    const r = surat.current?.getBoundingClientRect()
    if (r) set({ x: chek(((e.clientX - r.left) / r.width) * 1080, 0, 1080), y: chek(((e.clientY - r.top) / r.height) * 1920, 60, 1900) })
  }
  const tur = TURLAR.find(([, m]) => m === j.matn)?.[1] ?? 'ozim'
  const chap = j.ortada ? j.x - j.max / 2 : j.x
  return (
    <section
      className="card xg__k tbk__g"
      onDragOver={(e) => x.qulf || e.preventDefault()}
      onDrop={(e) => {
        if (x.qulf || !e.dataTransfer.files.length) return
        e.preventDefault()
        e.stopPropagation()
        yukla(e.dataTransfer.files[0])
      }}
    >
      {x.fon ? (
        <button
          type="button"
          className={`tbk__r is-tanlov${kutmoqda ? ' is-kut' : ''}`}
          disabled={x.qulf}
          aria-label="Yozuv joyini belgilash: rasmda kerakli joyni bosing yoki strelkalar bilan suring"
          onClick={(e) => e.detail && joyga(e)}
          onPointerDown={(e) => {
            if (e.pointerType === 'touch') return // telefonda bosiladi, sahifa odatdagidek suriladi
            e.currentTarget.setPointerCapture(e.pointerId)
            setSudralmoqda(true)
            joyga(e)
          }}
          onPointerMove={(e) => sudralmoqda && joyga(e)}
          onPointerUp={() => setSudralmoqda(false)}
          onPointerCancel={() => setSudralmoqda(false)}
          onKeyDown={(e) => {
            const q = { ArrowUp: [0, -10], ArrowDown: [0, 10], ArrowLeft: [-10, 0], ArrowRight: [10, 0] }[e.key]
            if (q) (e.preventDefault(), set({ x: chek(j.x + q[0], 0, 1080), y: chek(j.y + q[1], 60, 1900) }))
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {manba && <img ref={surat} src={manba} alt={`${g.t} uchun namuna`} draggable={false} onLoad={() => setKutmoqda(false)} onError={() => setKutmoqda(false)} />}
          {!x.qulf && <i className="tbk__ram" style={{ left: `${(Math.max(0, chap) / 1080) * 100}%`, width: `${(Math.min(j.max, 1080 - Math.max(0, chap)) / 1080) * 100}%`, top: `${((j.y - j.fs) / 1920) * 100}%`, height: `${((j.fs * 1.35) / 1920) * 100}%` }} />}
        </button>
      ) : (
        <button type="button" className="tbk__r is-yoq" disabled={pending} onClick={() => fayl.current?.click()}>{pending ? 'Yuklanmoqda…' : 'Rasm yuklash'}</button>
      )}
      <div className="tbk__m">
        <h2>{g.t}</h2>
        <input ref={fayl} type="file" hidden accept="image/jpeg,image/png,image/webp" aria-label={`${g.t} uchun rasm`} onChange={(e) => (yukla(e.target.files?.[0]), (e.target.value = ''))} />
        {!x.fon ? (
          <p>Tik rasm, 1080 × 1920. Rasmni shu yerga sudrab tashlash ham mumkin.</p>
        ) : x.qulf ? (
          <p>Bu guruhga yuborish boshlangan, rasm va yozuvlar endi o‘zgarmaydi.</p>
        ) : (
          <>
            <p>Rasmda yozuv turadigan joyni bosing yoki ramkani sudrang. Namuna odamlarga boradigani bilan bir xil.</p>
            <div className="tbk__yl" role="group" aria-label="Rasmdagi yozuvlar">
              {l.map((y, i) => <button key={i} type="button" className="btn btn-sm btn-ghost" aria-pressed={i === Math.min(n, l.length - 1)} onClick={() => setN(i)}>{i + 1}-yozuv</button>)}
              {l.length < YOZUV_MAX && <button type="button" className="btn btn-sm btn-ghost" onClick={() => (setL([...l, { ...YOZUV, ...j, matn: '{tashkilot}', shrift: 'zamonaviy', fs: 34, y: chek(j.y + 110, 60, 1900) }]), setN(l.length))}>+ Yozuv qo‘shish</button>}
              {l.length > 1 && <button type="button" className="btn btn-sm btn-ghost" onClick={() => (setL(l.filter((_, i) => i !== Math.min(n, l.length - 1))), setN(0))}>Shu yozuvni olib tashlash</button>}
            </div>
            <div className="tbk__b">
              <label className="keng">Nima yoziladi<select className="inp" value={tur} onChange={(e) => set({ matn: e.target.value === 'ozim' ? `${j.matn} ` : e.target.value })}>{TURLAR.map(([t, m]) => <option key={m} value={m}>{t}</option>)}<option value="ozim">O‘zim yozaman</option></select></label>
              {tur === 'ozim' && (
                <div className="keng tbk__mt">
                  <label>Matni<input className="inp" value={j.matn} maxLength={120} onChange={(e) => set({ matn: e.target.value })} /></label>
                  <div className="xg__amal">{Object.entries(MAYDON).map(([q, t]) => <button key={q} type="button" className="btn btn-sm btn-ghost" onClick={() => set({ matn: `${j.matn.trimEnd()} {${q}}`.trim().slice(0, 120) })}>+ {t}</button>)}</div>
                  <small>Har bir odamning o‘z ma’lumoti qo‘yiladi. *Yulduzcha* orasidagi so‘z ikkinchi rangda chiqadi.</small>
                </div>
              )}
              <label>Namuna odam<select className="inp" value={odam} onChange={(e) => setOdam(+e.target.value)}>{NAMUNALAR.map((y, i) => <option key={y.raqam} value={i}>{y.ism} {y.ota}</option>)}</select></label>
              <label>Joylashuvi<select className="inp" value={j.ortada ? 'orta' : 'chap'} onChange={(e) => set({ ortada: e.target.value === 'orta' })}><option value="orta">O‘rtaga tekislangan</option><option value="chap">Chapga tekislangan</option></select></label>
              <label>Harf o‘lchami: {j.fs}<input type="range" min={20} max={140} value={j.fs} onChange={(e) => set({ fs: +e.target.value })} /></label>
              <label>Eng katta kengligi: {j.max}<input type="range" min={200} max={1080} step={10} value={j.max} onChange={(e) => set({ max: +e.target.value })} /></label>
              <label>Shrifti<select className="inp" value={j.shrift} onChange={(e) => set({ shrift: e.target.value as Shrift })}>{Object.entries(SHRIFT).map(([q, t]) => <option key={q} value={q}>{t}</option>)}</select></label>
              <div className="tbk__rg">
                <label className="is-rang">Rangi<input type="color" value={j.rang} onChange={(e) => set({ rang: e.target.value })} /></label>
                {j.matn.includes('*') && <label className="is-rang">Ikkinchi rang<input type="color" value={j.kursiv} onChange={(e) => set({ kursiv: e.target.value })} /></label>}
              </div>
              <label className="keng is-rang"><input type="checkbox" checked={j.ikki} onChange={(e) => set({ ikki: e.target.checked })} /> Juda uzun bo‘lsa, ikki qatorga bo‘linsin</label>
            </div>
            <div className="xg__amal">
              <button type="button" className="btn btn-primary btn-sm" disabled={pending || !ozgardi} onClick={() => bajar(() => joySaqla(bayram, x.v, l))}>{ozgardi ? 'Saqlash' : 'Saqlangan'}</button>
              {boshqalar > 0 && <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => bajar(() => joyHammaga(bayram, l))}>Hamma guruhga shunday qo‘yish</button>}
              <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => fayl.current?.click()}>{pending ? 'Bajarilmoqda…' : 'Rasmni almashtirish'}</button>
            </div>
          </>
        )}
        {xabar}
      </div>
    </section>
  )
}

/** Fayl nomidan guruhi: “koordinatorlar.png” koordinatorlarga. Tanilmagani bo‘sh qolgan guruhlarga tartib bilan tushadi */
function taqsimla(f: File[], ochiq: Guruh[]): [Guruh, File][] {
  if (f.length === 1) return ochiq.map((g) => [g, f[0]])
  const BELGI: Record<Guruh, RegExp> = { yetakchilar: /yetakchi|lider|leader/i, koordinatorlar: /[ck]oo?rd/i, azolar: /a.?zo|member/i }
  const m = new Map<Guruh, File>()
  const qolgan: File[] = []
  for (const x of f) {
    const g = ochiq.find((q) => !m.has(q) && BELGI[q].test(x.name))
    if (g) m.set(g, x)
    else qolgan.push(x)
  }
  for (const g of ochiq) if (!m.has(g) && qolgan.length) m.set(g, qolgan.shift()!)
  return [...m]
}

export function BayramFonlari({ bayram, l }: { bayram: string; l: FonHolati[] }) {
  const { pending, xabar, bajar } = useAmal()
  const [kim, setKim] = useState<Guruh | ''>('')
  const [ish, setIsh] = useState('')
  const [ustida, setUstida] = useState(false)
  const fayl = useRef<HTMLInputElement>(null)
  const ochiq = l.filter((x) => !x.qulf).map((x) => x.v)
  const yukla = (r: FileList | null) => {
    const f = [...(r ?? [])].slice(0, 3)
    if (!f.length || !ochiq.length) return
    setKim('')
    const t = taqsimla(f, ochiq)
    bajar(async () => {
      for (const [i, [g, x]] of t.entries()) {
        setIsh(`${i + 1} / ${t.length} yuklanmoqda`)
        const q = await yuklash(bayram, g, x)
        if (!q.ok) return (setIsh(''), { ok: false, message: `${GURUHLAR.find((y) => y.v === g)!.t}: ${q.message}` })
      }
      setIsh('')
      return { ok: true, message: f.length === 1 ? 'Rasm hamma guruhga qo‘yildi. Endi yozuv joyini belgilang.' : 'Rasmlar yuklandi. Endi yozuv joyini belgilang.' }
    })
  }
  return (
    <div className="xg tbk">
      {ochiq.length > 0 && (
        <section
          className={`card xg__k tbk__u${ustida ? ' is-ustida' : ''}`}
          onDragOver={(e) => (e.preventDefault(), setUstida(true))}
          onDragLeave={() => setUstida(false)}
          onDrop={(e) => (e.preventDefault(), setUstida(false), yukla(e.dataTransfer.files))}
        >
          <h2>Otkritka rasmlari</h2>
          <p>Uchta rasmni birdan tanlang yoki shu yerga sudrab tashlang. Bitta rasm tanlasangiz, u hamma guruhga qo‘yiladi. O‘lchami 1080 × 1920, JPG, PNG yoki WEBP. Ism yoziladigan joyni bo‘sh qoldiring.</p>
          <div className="xg__amal">
            <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={() => fayl.current?.click()}>{ish || 'Rasmlarni tanlash'}</button>
            <a className="btn btn-ghost btn-sm" href="/hujjatlar/tabriknoma-andoza.png" download>Dizayner uchun andoza</a>
          </div>
          <input ref={fayl} type="file" hidden multiple accept="image/jpeg,image/png,image/webp" aria-label="Uchta rasmni birdan yuklash" onChange={(e) => (yukla(e.target.files), (e.target.value = ''))} />
          {!kim && xabar}
        </section>
      )}
      {l.map((x) => (
        <GuruhFoni
          key={`${x.v}-${x.fon}-${JSON.stringify(x.joy)}`}
          bayram={bayram}
          x={x}
          boshqalar={l.filter((y) => y.v !== x.v && y.fon && !y.qulf).length}
          pending={pending}
          bajar={(f, k) => (setKim(x.v), bajar(f, k))}
          xabar={kim === x.v ? xabar : null}
        />
      ))}
    </div>
  )
}
