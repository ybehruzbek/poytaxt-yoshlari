'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'

import type { InboxRow } from '@/lib/boshqaruv/inbox'
import type { InboxSlug, StatusOpt } from '@/lib/boshqaruv/inbox-config'

import { xato } from '../amal'
import { Icon } from '../Icon'
import { xabar } from '../Xabar'
import { ommaviyHolat } from './ommaviy'
import { OMMAVIY } from './ommaviy-holat'

type Qator = InboxRow & { href: string }

/** Kiruvchi xabarlar ro‘yxati: J va K tugmalari bilan yurish, belgilab bir nechtasiga birdan holat berish */
export function Royxat({ slug, rows, id, statuses }: { slug: InboxSlug; rows: Qator[]; id: number; statuses: StatusOpt[] }) {
  const router = useRouter()
  const [tanlov, setTanlov] = useState<number[]>([])
  const [sora, setSora] = useState<StatusOpt | null>(null)
  const [pending, start] = useTransition()
  const el = useRef<HTMLUListElement>(null)
  const amallar = statuses.filter((s) => OMMAVIY[slug]?.includes(s.v))
  const mumkin = (r: Qator) => !r.guv && (slug === 'appeals' || slug === 'text-errors' || !['qabul', 'rad', 'tekshir'].includes(r.status))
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
    el.current?.querySelector('.is-act')?.scrollIntoView({ block: 'nearest' })
  }, [id])

  const bajar = (s: StatusOpt) =>
    start(async () => {
      const r = await ommaviyHolat(slug, sel, s.v).catch(xato)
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
            {sel.length ? `${sel.length} ta tanlandi` : 'Barchasini tanlash'}
          </label>
          {sel.length > 0 &&
            (sora ? (
              <span className="pub-confirm">
                {sel.length} ta yozuvning holati “{sora.t}” bo‘lsinmi?{slug === 'appeals' && sora.v === 'yopildi' && ' Telegrami ulangan murojaatchilarga bu haqda xabar boradi.'}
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
