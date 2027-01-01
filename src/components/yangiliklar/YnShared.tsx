import { useState } from 'react'

import { More } from '@/components/site/MoreBtn'
import { YN_BIRDAN } from '@/lib/news'
import type { Rubrika } from '@/lib/yangiliklar'

import type { YnItem } from './data'
import { Rasm } from './Rasm'

/** Turkum yorliği (rangli kapsula) */
export function Chip({ it }: { it: YnItem }) {
  return <span className={`yn-chip ${it.tone}`}>{it.categoryLabel}</span>
}

/** Rasm o‘z shaklida (kesilmaydi) */
export function Img({ it, sizes = '(max-width: 560px) 92vw, 300px', birinchi }: { it: YnItem; sizes?: string; birinchi?: boolean }) {
  return <Rasm src={it.image} eni={it.eni} alt={it.imageAlt} nisbat={it.nisbat} sizes={sizes} birinchi={birinchi} className="yn-img" />
}

/** Vaqt yozuvi: “Bugun, 10:00” yoki “5-noyabr, 10:00” */
export function When({ it, className = 'yn-when' }: { it: YnItem; className?: string }) {
  return (
    <time className={className} dateTime={it.dateISO}>
      {it.rel}, {it.time}
    </time>
  )
}

/** Kun yozuvi (vaqtsiz): “Bugun”, “Keça”, “5-noyabr” */
export function Day({ it, className = 'yn-when' }: { it: YnItem; className?: string }) {
  return (
    <time className={className} dateTime={it.dateISO}>
      {it.rel}
    </time>
  )
}

export type YnCat = 'all' | YnItem['category']

/**
 * Rubrika va ro‘yxat. Sahifa bilan faqat eng yangi bo‘lak keladi; rubrika tanlansa yoki “Ko‘proq ko‘rsatish” bosilsa, qolgani serverdan olinadi.
 * `list` — hozir ko‘rinadigani (birinchisi asosiy yangilik), `jami` — shu rubrikada jami nechta.
 */
export function useYangiliklar(items: YnItem[], rubrika: Rubrika[], o: { teg?: string; locale: string }, qadam: number) {
  const bosh = qadam + 1
  const [cat, qoy] = useState<YnCat>('all')
  const [olingan, setOlingan] = useState<Partial<Record<YnCat, YnItem[]>>>({})
  const [soni, setSoni] = useState(bosh)
  const [band, setBand] = useState(false)
  const [xato, setXato] = useState(false)
  const jamisi = (k: YnCat) => (k === 'all' ? rubrika.reduce((a, r) => a + r.n, 0) : (rubrika.find((r) => r.k === k)?.n ?? 0))
  const bori = (k: YnCat) => olingan[k] ?? (k === 'all' ? items : items.filter((it) => it.category === k))

  /** Kamida `n` ta bo‘lsin: yetmasa, keyingi bo‘laklar olinadi */
  const toldir = async (k: YnCat, n: number): Promise<boolean> => {
    // rubrikaning boshqa bo‘lakdan saralab olingani o‘z ro‘yxatining boshi emas: u boshidan olinadi
    let l = olingan[k] ?? (k === 'all' ? items : [])
    const kerak = Math.min(n, jamisi(k))
    if (bori(k).length >= kerak && (k === 'all' || olingan[k])) return true
    if (k !== 'all' && !olingan[k] && bori(k).length >= jamisi(k)) return true
    setBand(true)
    setXato(false)
    try {
      for (let dan = Math.floor(l.length / YN_BIRDAN) * YN_BIRDAN; l.length < kerak; dan += YN_BIRDAN) {
        const q = new URLSearchParams({ til: o.locale, dan: String(dan), ...(o.teg && { teg: o.teg }), ...(k !== 'all' && { turkum: k }) })
        const r = await fetch(`/api/yangiliklar?${q}`)
        if (!r.ok) throw new Error(String(r.status))
        const y = (await r.json()) as YnItem[]
        if (!y.length) break
        // shu orada yangi maqola chiqsa, bo‘laklar suriladi: takrori tashlanadi
        const ids = new Set(l.map((x) => x.id))
        l = [...l, ...y.filter((x) => !ids.has(x.id))]
      }
      setOlingan((x) => ({ ...x, [k]: l }))
      return true
    } catch {
      setXato(true)
      return false
    } finally {
      setBand(false)
    }
  }
  const qolgan = (n: number) => (jamisi(cat) - n === 1 ? n + 1 : n)
  return {
    cat,
    list: bori(cat).slice(0, soni),
    jami: jamisi(cat),
    band,
    xato,
    setCat: (k: YnCat) => {
      qoy(k)
      setSoni(jamisi(k) === bosh + 1 ? bosh + 1 : bosh)
      void toldir(k, bosh + 1)
    },
    yana: async () => {
      const n = qolgan(soni + qadam)
      if (!band && (await toldir(cat, n))) setSoni(n)
    },
    yig: () => setSoni(bosh),
  }
}

/** Rubrikalar: “Barçasi” + har turkum (yonida son) */
export function Rubrics({ rubrika, cat, onPick }: { rubrika: Rubrika[]; cat: YnCat; onPick: (k: YnCat) => void }) {
  return (
    <div className="chips yn-rub" role="group" aria-label="Rubrikalar">
      <button type="button" aria-pressed={cat === 'all'} onClick={() => onPick('all')}>
        Barchasi <span>{rubrika.reduce((a, r) => a + r.n, 0)}</span>
      </button>
      {rubrika.map((r) => (
        <button key={r.k} type="button" aria-pressed={cat === r.k} onClick={() => onPick(r.k)}>
          {r.t} <span>{r.n}</span>
        </button>
      ))}
    </div>
  )
}

/** Yagona “Batafsil” belgisi — butun karta havolasi ičida */
export function Read() {
  return (
    <span className="more-btn">
      <More />
    </span>
  )
}

/** Kunlar böyiça guruhlaş (tartib saqlanadi) */
export function byDay(items: YnItem[]) {
  const days = [...new Set(items.map((it) => it.dayKey))]
  return days.map((d) => items.filter((it) => it.dayKey === d))
}
