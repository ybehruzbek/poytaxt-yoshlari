'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'

import type { InboxRow } from '@/lib/boshqaruv/inbox'
import type { InboxSlug, StatusOpt } from '@/lib/boshqaruv/inbox-config'
import { birgaTasdiqla } from '@/lib/boshqaruv/officer-actions'

import { xato } from '../amal'
import { Icon } from '../Icon'
import { xabar } from '../Xabar'
import { ommaviyHolat } from './ommaviy'
import { OMMAVIY } from './ommaviy-holat'

/** Holat emas, qaror: yetakchisi tasdiqlagan arizalarga birga guvohnoma beriladi */
const TASDIQ: StatusOpt = { v: 'birga-tasdiq', t: 'Tasdiqlash va guvohnoma berish', tone: 'green' }

type Qator = InboxRow & { href: string }

/** OTT yetakchisining javobi: “kim” — u OTTda guvohnomali yetakchi hali yo‘q */
const KORIK = { ha: ['green', 'Yetakchi tasdiqlagan'], yoq: ['pink', 'Yetakchi rad etgan'], kim: ['orange', 'Yetakchisi yo‘q'] } as const

/** Kiruvchi xabarlar ro‘yxati: J va K tugmalari bilan yurish, belgilab bir nechtasiga birdan holat berish */
export function Royxat({ slug, rows, id, statuses, isAdmin }: { slug: InboxSlug; rows: Qator[]; id: number; statuses: StatusOpt[]; isAdmin: boolean }) {
  const router = useRouter()
  const [tanlov, setTanlov] = useState<number[]>([])
  const [sora, setSora] = useState<StatusOpt | null>(null)
  const [pending, start] = useTransition()
  const el = useRef<HTMLUListElement>(null)
  const birga = slug === 'officers' && isAdmin
  const amallar = birga ? [TASDIQ] : statuses.filter((s) => OMMAVIY[slug]?.includes(s.v))
  const mumkin = (r: Qator) => (birga ? r.status === 'yangi' && r.korik === 'ha' && !r.guv : !r.guv && (slug === 'appeals' || slug === 'text-errors' || !['qabul', 'rad', 'tekshir'].includes(r.status)))
  const belgilanadigan = amallar.length ? rows.filter(mumkin).map((r) => r.id) : []
  // boshqa varaq yoki sahifaga o‘tilganda ko‘rinmay qolgan qatorlar tanlovda turmaydi
  const sel = tanlov.filter((x) => belgilanadigan.includes(x))

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      // e.code — klaviatura ruscha bo‘lsa ham shu tugmaning o‘zi
      const d = e.code === 'KeyJ' ? 1 : e.code === 'KeyK' ? -1 : 0
      if (!d || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('.dlg')) return
      if ((e.target as HTMLElement).closest('input:not([type="checkbox"]), textarea, select, [contenteditable="true"], .pk.open')) return
      const i = rows.findIndex((r) => r.id === id)
      const r = i < 0 ? rows[0] : rows[i + d]
      if (!r) return
      e.preventDefault()
      router.push(r.href, { scroll: false })
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [rows, id, router])

  useEffect(() => {
    // faqat ro‘yxatning o‘zi aylanadi: scrollIntoView butun sahifani ham surib, ochilgan yozuvning ismini yashirib qo‘yardi
    const a = el.current?.querySelector<HTMLElement>('.is-act')
    let r = a?.parentElement
    while (r && r !== document.body && !(r.scrollHeight > r.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(r).overflowY))) r = r.parentElement
    if (!a || !r || r.matches('.main, body')) return
    const k = a.getBoundingClientRect(), o = r.getBoundingClientRect()
    if (k.bottom > o.bottom) r.scrollTop += k.bottom - o.bottom
    else if (k.top < o.top) r.scrollTop -= o.top - k.top
  }, [id])

  const bajar = (s: StatusOpt) =>
    start(async () => {
      const r = await (s === TASDIQ ? birgaTasdiqla(sel) : ommaviyHolat(slug, sel, s.v)).catch(xato)
      xabar(r.message, !r.ok)
      setSora(null)
      setTanlov([])
      router.refresh()
    })

  return (
    <>
      {belgilanadigan.length > 0 && (
        <div className={sel.length ? 'ommaviy is-on' : 'ommaviy'} role="group" aria-label="Tanlanganlar bilan amallar">
          <label>
            <input type="checkbox" className="chk" checked={sel.length === belgilanadigan.length} onChange={() => setTanlov(sel.length === belgilanadigan.length ? [] : belgilanadigan)} />
            {sel.length ? `${sel.length} ta tanlandi` : birga ? `Yetakchisi tasdiqlaganlarni tanlash (${belgilanadigan.length})` : 'Barchasini tanlash'}
          </label>
          {sel.length > 0 &&
            (sora ? (
              <span className="pub-confirm">
                {sora === TASDIQ ? `Yetakchisi tasdiqlagan ${sel.length} ta arizaga guvohnoma berilsinmi? Har biriga Telegramda yuboriladi.` : `${sel.length} ta yozuvning holati “${sora.t}” bo‘lsinmi?`}
                <button type="button" className="btn btn-sm btn-primary" disabled={pending} onClick={() => bajar(sora)}>
                  {pending ? 'Bajarilmoqda…' : 'Ha'}
                </button>
                <button type="button" className="btn btn-sm btn-ghost" disabled={pending} onClick={() => setSora(null)}>
                  Yo‘q
                </button>
              </span>
            ) : (
              <span>
                {amallar.map((s) => (
                  <button key={s.v} type="button" className="btn btn-sm btn-ghost" onClick={() => setSora(s)}>
                    {s.t}
                  </button>
                ))}
              </span>
            ))}
        </div>
      )}
      <ul className="list inbox__rows" ref={el}>
        {rows.map((r) => {
          const st = statuses.find((s) => s.v === r.status)
          return (
            <li key={r.id} className={belgilanadigan.length ? 'irow-t' : undefined}>
              {belgilanadigan.length > 0 &&
                (belgilanadigan.includes(r.id) ? (
                  <label className="irow-t__chk">
                    <input type="checkbox" className="chk" checked={sel.includes(r.id)} onChange={() => setTanlov(sel.includes(r.id) ? sel.filter((x) => x !== r.id) : [...sel, r.id])} aria-label={`Tanlash: ${r.title}`} />
                  </label>
                ) : (
                  <span />
                ))}
              <Link href={r.href} className={`irow${r.id === id ? ' is-act' : r.status === 'yangi' && slug !== 'memberships' ? ' is-new' : ''}${r.yetakchi ? ' is-yetakchi' : ''}`} scroll={false} aria-current={r.id === id ? 'true' : undefined}>
                <div className="irow__top">
                  <b>{r.title}</b>
                  <span className="irow__when">{r.when}</span>
                </div>
                {r.sub && <p>{r.sub}</p>}
                <div className="irow__tags">
                  {r.tag && <span className={`pill no-dot t-${r.tag.tone}`}>{r.tag.t}</span>}
                  {st && <span className={`pill t-${st.tone}`}>{st.t}</span>}
                  {r.korik && !r.guv && <span className={`pill no-dot t-${KORIK[r.korik][0]}`}>{KORIK[r.korik][1]}</span>}
                  {r.kun > 0 && (
                    <span className="irow__kun">
                      <Icon name="history" size={13} />
                      {r.kun} kundan beri kutmoqda
                    </span>
                  )}
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
      {rows.length > 1 && (
        <p className="kbd-hint inbox__kbd">
          <kbd>J</kbd> keyingi, <kbd>K</kbd> oldingi
        </p>
      )}
    </>
  )
}
