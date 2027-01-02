'use client'

import { lotin, mosmi, tekis } from '@/lib/qidir'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { type KeyboardEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { NAV } from '@/config/nav'
import type { Locale } from '@/i18n/config'
import { toJoriyAlifbo } from '@/lib/alifbo'

/**
 * Navbardagi qidiruv: lupa bosilganda kapsulaning o'zi qidiruv qatoriga aylanadi, natijalar uning ostida chiqadi
 * (foydalanuvchi 2026-12-15 da uch variantdan A ni tanlagan). Sahifalar — config/nav.ts dan, yangiliklar — bazadan
 * (/api/news, mehmonga faqat e'lon qilinganlari), yetakchilar — maktab/data.ts dan (oyna ochilganda yuklanadi).
 */
type Natija = { href: string; t: string; d?: string; img?: string; k?: string }
type Guruh = { nom: string; items: Natija[] }

/** Menyuda yo‘q, lekin ko‘p izlanadigan sahifalar; `k` — ekranda ko‘rinmaydigan kalit so‘zlar */
const QOSHIMCHA: Natija[] = [
  { href: '/boglanish/azo-bolish', t: 'A’zolik guvohnomasi', d: 'A’zo bo‘lish arizasi va elektron guvohnoma' },
  { href: '/kabinet', t: 'Shaxsiy kabinet', d: 'Guvohnoma, arizalar holati va yutuqlar', k: 'kabinet kirish mening guvohnomam profil login' },
  { href: '/boglanish/yetakchi-guvohnomasi', t: 'Yoshlar yetakchisi guvohnomasi', d: 'OTT, fakultet va yo‘nalish yetakchilari uchun ariza', k: 'guvohnoma yetakchi sardor' },
  { href: '/boglanish/yetakchi-guvohnomasi', t: 'Guvohnomani tekshirish', d: 'Haqiqiyligi guvohnomadagi QR kod orqali tekshiriladi', k: 'tekshiruv haqiqiyligi qr kod' },
  { href: '/hujjatlar/normativ/ustav', t: 'Ittifoq Ustavi', d: 'Maqsad va vazifalar, a’zolik, rahbar organlari', k: 'ustav nizom' },
]
/** Menyu sahifalarining qo‘shimcha kalit so‘zlari */
const KALIT: Record<string, string> = {
  '/boglanish/azo-bolish': 'ariza royxatdan otish',
  '/boglanish/murojaat': 'murojaat ariza taklif shikoyat xat',
  '/faoliyat/volontyorlik': 'volontyor guvohnomasi kongilli',
  '/faoliyat/talabalar-tuzilmalari': 'klub togarak jamoa uyushma talaba tashkilot',
  '/boglanish/aloqa': 'telefon manzil pochta qabul',
}
const SAHIFALAR: Natija[] = NAV.flatMap((g) =>
  g.href
    ? [{ href: g.href, t: g.label, d: 'Kengash faoliyatiga oid yangiliklar' }]
    : (g.items ?? []).flatMap((i) => [
        { href: i.href, t: i.label, d: i.desc ?? g.label },
        ...(i.children ?? []).map((c) => ({ href: c.href, t: c.label, d: i.label })),
      ]),
)
  .map((s): Natija => ({ ...s, k: KALIT[s.href] }))
  .concat(QOSHIMCHA)

/** Moslik darajasi: 0 — sarlavhada, 1 — kalit so‘zda, 2 — tavsifda; -1 — mos emas */
const daraja = (q: string, x: Natija) => (mosmi(q, x.t) ? 0 : mosmi(q, x.t, x.k) ? 1 : mosmi(q, x.t, x.k, x.d) ? 2 : -1)
const saralash = (q: string, l: Natija[]) =>
  l
    .map((x) => ({ x, n: daraja(q, x) }))
    .filter((r) => r.n >= 0)
    .sort((a, b) => a.n - b.n)
    .map((r) => r.x)
const TEZKOR = [
  '/boglanish/azo-bolish',
  '/boglanish/murojaat',
  '/faoliyat/grantlar',
  '/faoliyat/stipendiyalar',
  '/faoliyat/tanlovlar',
  '/biz-haqimizda/yetakchilik-maktabi',
].flatMap((h) => SAHIFALAR.find((s) => s.href === h) ?? [])

/** Topilgan qismni ajratib ko'rsatadi */
function Belgi({ s, q }: { s: string; q: string }): ReactNode {
  const n = tekis(q.trim())
  if (!n) return s
  // tekislangan matndagi o'rinni asl matndagi o'ringa qaytaradi
  const joy: number[] = []
  let t = ''
  ;[...s].forEach((c, i) => {
    const x = tekis(c)
    if (x) {
      t += x
      for (let k = 0; k < x.length; k++) joy.push(i)
    }
  })
  const a = t.indexOf(n)
  if (a < 0) return s
  const bosh = joy[a]
  const ox = joy[a + n.length - 1] + 1
  return (
    <>
      {s.slice(0, bosh)}
      <mark>{s.slice(bosh, ox)}</mark>
      {s.slice(ox)}
    </>
  )
}

const Lupa = ({ size = 18 }: { size?: number }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-4-4" />
  </svg>
)

export function Qidiruv({ locale }: { locale: Locale }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [faol, setFaol] = useState(0)
  const [kishilar, setKishilar] = useState<Natija[]>([])
  const [yangilik, setYangilik] = useState<{ q: string; items: Natija[] }>({ q: '', items: [] })
  const [joy, setJoy] = useState({ top: 0, left: 0, width: 0, height: 0 })
  const btn = useRef<HTMLButtonElement>(null)
  const inp = useRef<HTMLInputElement>(null)
  const quti = useRef<HTMLDivElement>(null)

  const pathname = usePathname()
  const [last, setLast] = useState(pathname)
  if (pathname !== last) {
    setLast(pathname)
    setOpen(false)
  }

  const och = () => {
    const r = btn.current?.closest('.header')?.getBoundingClientRect()
    if (r) setJoy({ top: r.top, left: r.left, width: r.width, height: r.height })
    setOpen(true)
  }
  const yop = () => {
    setOpen(false)
    setQ('')
    setFaol(0)
    btn.current?.focus()
  }

  // Ctrl/⌘ + K — istalgan joydan ochiladi
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        btn.current?.click()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  // ochilganda: kursor maydonda, orqa sahifa siljimaydi, yetakchilar ro'yxati shunda yuklanadi
  useEffect(() => {
    if (!open) return
    inp.current?.focus()
    // aylantirish yo'lagi joyi saqlanadi — aks holda sahifa yon tomonga siljiydi
    const h = document.documentElement.style
    h.overflow = 'hidden'
    h.scrollbarGutter = 'stable'
    import('@/components/maktab/data').then(({ SHAXSLAR }) =>
      setKishilar(
        SHAXSLAR.map((x) => ({
          href: `/biz-haqimizda/yetakchilik-maktabi/${x.slug}`,
          t: x.name,
          d: x.hozir,
          img: x.img,
        })),
      ),
    )
    return () => {
      h.overflow = ''
      h.scrollbarGutter = ''
    }
  }, [open])

  // yangi alifboda, kirillda yoki oddiy apostrof bilan yozilsa ham bazadagi joriy alifboga mos keladi
  const s = toJoriyAlifbo(lotin(q.trim()))
  useEffect(() => {
    if (s.length < 2) return
    const ac = new AbortController()
    const id = window.setTimeout(async () => {
      try {
        const p = new URLSearchParams({
          limit: '5',
          depth: '0',
          sort: '-publishedAt',
          'where[title][like]': s,
          // sanasi kelajakka qo'yilgan yangilik vaqti kelguncha chiqmaydi
          'where[publishedAt][less_than_equal]': new Date().toISOString(),
          'select[title]': 'true',
          'select[slug]': 'true',
          'select[publishedAt]': 'true',
        })
        const r = await fetch(`/api/news?${p}`, { signal: ac.signal })
        if (!r.ok) throw new Error(String(r.status))
        const { docs } = (await r.json()) as {
          docs: { title: string; slug: string; publishedAt: string }[]
        }
        setYangilik({
          q: s,
          items: docs.map((d) => ({
            href: `/yangiliklar/${d.slug}`,
            t: d.title,
            d: d.publishedAt.slice(0, 10).split('-').reverse().join('.'),
          })),
        })
      } catch {
        // bekor qilingan so'rov e'tiborsiz qoladi; tarmoq xatosida sahifa va yetakchilar natijasi qolaveradi
        if (!ac.signal.aborted) setYangilik({ q: s, items: [] })
      }
    }, 220)
    return () => {
      window.clearTimeout(id)
      ac.abort()
    }
  }, [s])

  const guruhlar = useMemo<Guruh[]>(() => {
    if (s.length < 2) return [{ nom: 'Ko‘p so‘raladigan bo‘limlar', items: TEZKOR }]
    return [
      { nom: 'Sahifalar', items: saralash(s, SAHIFALAR).slice(0, 5) },
      { nom: 'Yangiliklar', items: yangilik.q === s ? yangilik.items : [] },
      { nom: 'Yetakchilik maktabi', items: saralash(s, kishilar).slice(0, 5) },
    ].filter((g) => g.items.length)
  }, [s, yangilik, kishilar])
  const jami = guruhlar.reduce((a, g) => a + g.items.length, 0)
  const kutilmoqda = s.length >= 2 && yangilik.q !== s

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      yop()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!jami) return
      const k = (faol + (e.key === 'ArrowDown' ? 1 : -1) + jami) % jami
      setFaol(k)
      quti.current?.querySelector(`[data-k="${k}"]`)?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter' && e.target === inp.current) {
      quti.current?.querySelector<HTMLElement>(`[data-k="${faol}"]`)?.click()
    } else if (e.key === 'Tab') {
      // fokus oyna ichida aylanadi
      const f = [...(quti.current?.querySelectorAll<HTMLElement>('input, button, a[href]') ?? [])]
      const uch = e.shiftKey ? f[0] : f[f.length - 1]
      if (document.activeElement === uch) {
        e.preventDefault()
        ;(e.shiftKey ? f[f.length - 1] : f[0])?.focus()
      }
    }
  }

  const oyna = (
    <div className="qd" onKeyDown={onKey}>
      <div className="qd-parda" onClick={yop} />
      <div
        className="qd-quti"
        ref={quti}
        role="dialog"
        aria-modal="true"
        aria-label="Saytdan qidirish"
        style={
          {
            '--qt': `${joy.top}px`,
            '--ql': `${joy.left}px`,
            '--qw': `${joy.width}px`,
            '--qh': `${joy.height}px`,
          } as React.CSSProperties
        }
      >
        <div className="qd-qator">
          <Lupa size={22} />
          <input
            ref={inp}
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            spellCheck={false}
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setFaol(0)
            }}
            placeholder="Saytdan qidirish"
            aria-label="Saytdan qidirish"
          />
          <button type="button" className="qd-x" onClick={yop} aria-label="Qidiruvni yopish">
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <div className="qd-tana">
          {guruhlar.map((g, gi) => {
            const bosh = guruhlar.slice(0, gi).reduce((a, x) => a + x.items.length, 0)
            return (
              <section key={g.nom} className={s.length < 2 ? 'qd-g qd-tez' : 'qd-g'}>
                <h2>{g.nom}</h2>
                <ul>
                  {g.items.map((x, i) => (
                    <li key={x.href + x.t}>
                      <Link
                        href={`/${locale}${x.href}`}
                        data-k={bosh + i}
                        className={faol === bosh + i ? 'on' : undefined}
                        onPointerMove={() => setFaol(bosh + i)}
                        onClick={() => setOpen(false)}
                      >
                        {x.img && <Image src={x.img} alt="" width={44} height={54} sizes="44px" />}
                        <span>
                          <b>
                            <Belgi s={x.t} q={s.length < 2 ? '' : s} />
                          </b>
                          {x.d && <small>{x.d}</small>}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
          {!jami && (
            <p className="qd-yoq" role="status">
              {kutilmoqda ? 'Qidirilmoqda…' : 'Qidiruv bo‘yicha ma’lumot topilmadi.'}
            </p>
          )}
        </div>
      </div>
    </div>
  )

  return (
    <>
      <button
        ref={btn}
        type="button"
        className="a11y-btn qd-btn"
        aria-label="Saytdan qidirish"
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Saytdan qidirish"
        onClick={och}
      >
        <Lupa />
      </button>
      {open && createPortal(oyna, document.body)}
    </>
  )
}
