'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { type CSSProperties, type PointerEvent, useCallback, useEffect, useRef, useState } from 'react'

import { NAV, type NavGroup, groupPaths } from '@/config/nav'
import { logo } from '@/lib/logo'
import type { Locale } from '@/i18n/config'

import { A11yPanel } from './A11yPanel'
import { LangSwitch } from './LangSwitch'
import { Qidiruv } from './Qidiruv'
import { useAzo } from '@/lib/azo-belgisi'

const Chevron = ({ dir = 'down' }: { dir?: 'down' | 'right' }) => (
  <svg className={`chev chev-${dir}`} viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {dir === 'down' ? <path d="m6 9 6 6 6-6" /> : <path d="m9 6 6 6-6 6" />}
  </svg>
)
const Arrow = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

const Odam = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 20c1-4 4-6 8-6s7 2 8 6" />
  </svg>
)

/**
 * Navbar · tepada fonsiz va keng, aylantirganda shisha kapsulaga yiğiladi; menyu tuzilmasi: src/config/nav.ts.
 * Ochiladigan ro'yxat: hover yoki bosish bilan ochiladi; Esc / tashqariga bosish yopadi.
 */
export function Header({ locale }: { locale: Locale }) {
  const pathname = usePathname()
  const path = pathname.replace(new RegExp(`^/${locale}`), '') || '/'
  const L = (href: string) => `/${locale}${href}`

  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState<string | null>(null) // desktop: ochiq guruh
  const [drawer, setDrawer] = useState(false) // mobil menyu
  const [mOpen, setMOpen] = useState<string | null>(null) // mobil: ochiq guruh
  const headerRef = useRef<HTMLElement>(null)
  const closeTimer = useRef<number | undefined>(undefined)

  // navbar doim körinib turadi; aylantirilganda faqat oq kapsulaga aylanadi
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY
      setScrolled(y > 8)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // sahifa almashganda hamma menyular yopiladi (render paytida, effektsiz)
  const [lastPath, setLastPath] = useState(pathname)
  if (pathname !== lastPath) {
    setLastPath(pathname)
    setOpen(null)
    setDrawer(false)
  }

  const closeAll = useCallback(() => {
    setOpen(null)
    setDrawer(false)
  }, [])

  // tashqariga bosish va Esc — yopadi
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!headerRef.current?.contains(e.target as Node)) closeAll()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const key = open
      closeAll()
      if (key) document.getElementById(`nb-${key}`)?.focus()
    }
    document.addEventListener('click', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('click', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, closeAll])

  // hover: kichik kechikish bilan yopiladi (sichqoncha panelga o'tguncha)
  const hoverOpen = (key: string | null) => {
    window.clearTimeout(closeTimer.current)
    setOpen(key)
  }
  const hoverClose = () => {
    window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => setOpen(null), 160)
  }

  // menyu bandlari ustida sirpanib yuradigan yumşoq fon
  const [pill, setPill] = useState<{ x: number; w: number; on: boolean }>({ x: 0, w: 0, on: false })
  const pillTo = (e: PointerEvent<HTMLLIElement>) => {
    const li = e.currentTarget
    setPill({ x: li.offsetLeft, w: li.offsetWidth, on: true })
  }

  const isActive = (g: NavGroup) => groupPaths(g).some((p) => path === p || path.startsWith(p + '/'))
  const joinHref = L('/boglanish/azo-bolish')
  const azo = useAzo()

  return (
    <div className={`site-head${scrolled ? ' scrolled' : ''}${open ? ' menu-open' : ''}`} id="siteHead">
      <a
        href="#mazmun"
        className="otish"
        onClick={(e) => {
          const m = document.querySelector('main')
          if (!m) return
          e.preventDefault()
          m.tabIndex = -1
          m.focus()
        }}
      >
        Asosiy mazmunga o‘tish
      </a>
      <div className="wrap">
        <header
          className="header"
          ref={headerRef}
          onPointerLeave={hoverClose}
          onBlur={(e) => {
            // Safari havola bosilganda unga fokus bermaydi (relatedTarget bo‘sh): menyu bosish yetib kelguncha yopilib qolmasin
            if (e.relatedTarget && !headerRef.current?.contains(e.relatedTarget as Node)) setOpen(null)
          }}
        >
          <Link href={`/${locale}`} className="logo" aria-label="Bosh sahifa">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img {...logo(locale)} alt="O‘zbekiston yoshlar ittifoqi Toshkent shahar hududiy Kengashi" />
          </Link>

          {/* ===== Kompyuter menyusi ===== */}
          <nav className="mnav" aria-label="Asosiy menyu">
            <ul onPointerLeave={() => setPill((p) => ({ ...p, on: false }))}>
              <li
                className={`mnav-pill${pill.on ? ' on' : ''}`}
                aria-hidden="true"
                role="presentation"
                style={{ translate: `${pill.x}px 0`, width: pill.w }}
              />
              {NAV.map((g, k) =>
                g.href ? (
                  <li
                    key={g.key}
                    style={{ '--k': k } as CSSProperties}
                    onPointerEnter={(e) => {
                      hoverOpen(null)
                      pillTo(e)
                    }}
                  >
                    <Link href={L(g.href)} className={`mnav-link${isActive(g) ? ' active' : ''}`} aria-current={isActive(g) ? 'page' : undefined}>
                      {g.label}
                    </Link>
                  </li>
                ) : (
                  <li
                    key={g.key}
                    className={open === g.key ? 'is-open' : undefined}
                    style={{ '--k': k } as CSSProperties}
                    onPointerEnter={(e) => {
                      hoverOpen(g.key)
                      pillTo(e)
                    }}
                  >
                    <button
                      id={`nb-${g.key}`}
                      type="button"
                      className={`mnav-link${isActive(g) ? ' active' : ''}`}
                      aria-expanded={open === g.key}
                      aria-controls={`np-${g.key}`}
                      onClick={() => setOpen((o) => (o === g.key ? null : g.key))}
                    >
                      {g.label} <Chevron />
                    </button>

                    <div className="dd" id={`np-${g.key}`} hidden={open !== g.key}>
                      <ul className="dd-list">
                        {g.items!.map((it, j) => (
                          <li key={it.href} className={it.children ? 'has-sub' : undefined} style={{ '--k': j } as CSSProperties}>
                            <Link href={L(it.href)} className={path === it.href ? 'cur' : undefined} aria-current={path === it.href ? 'page' : undefined}>
                              <span className="t">{it.label}</span>
                              {it.children && <Chevron dir="right" />}
                            </Link>
                            {it.children && (
                              <ul className="dd-sub">
                                {it.children.map((c) => (
                                  <li key={c.href}>
                                    <Link href={L(c.href)} className={path === c.href ? 'cur' : undefined} aria-current={path === c.href ? 'page' : undefined}>
                                      {c.label}
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </li>
                ),
              )}
            </ul>
          </nav>

          <div className="head-end">
            <Qidiruv locale={locale} />
            <A11yPanel />
            <LangSwitch locale={locale} path={path} />
            <Link href={L('/kabinet')} className="a11y-btn head-kab" aria-label="Shaxsiy kabinet" title="Shaxsiy kabinet" prefetch={false}>
              <Odam />
              <span>Kabinet</span>
            </Link>
            <Link href={azo ? L('/kabinet') : joinHref} className="btn btn-outline head-cta" prefetch={azo ? false : undefined}>
              {azo ? 'Kabinetim' : 'A’zo bo‘lish'}
            </Link>
          </div>
          <button
            className="burger"
            type="button"
            aria-label="Menyu"
            aria-controls="mdrawer"
            aria-expanded={drawer}
            onClick={() => setDrawer((d) => !d)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              {drawer ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>

          {/* ===== Mobil menyu (akkordeon) ===== */}
          <nav className="mdrawer" id="mdrawer" aria-label="Mobil menyu" hidden={!drawer}>
            <Link href={L('/kabinet')} className="m-top m-kab" prefetch={false}>
              Shaxsiy kabinet
              <Odam />
            </Link>
            <ul>
              {NAV.map((g) =>
                g.href ? (
                  <li key={g.key}>
                    <Link href={L(g.href)} className={`m-top${isActive(g) ? ' active' : ''}`}>
                      {g.label}
                    </Link>
                  </li>
                ) : (
                  <li key={g.key}>
                    <button
                      type="button"
                      className={`m-top${isActive(g) ? ' active' : ''}`}
                      aria-expanded={mOpen === g.key}
                      onClick={() => setMOpen((o) => (o === g.key ? null : g.key))}
                    >
                      {g.label} <Chevron />
                    </button>
                    <ul className="m-sub" hidden={mOpen !== g.key}>
                      {g.items!.map((it) => (
                        <li key={it.href}>
                          <Link href={L(it.href)}>{it.label}</Link>
                          {it.children && (
                            <ul>
                              {it.children.map((c) => (
                                <li key={c.href}>
                                  <Link href={L(c.href)}>{c.label}</Link>
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      ))}
                    </ul>
                  </li>
                ),
              )}
            </ul>
            <Link href={azo ? L('/kabinet') : joinHref} className="btn btn-primary m-join" prefetch={azo ? false : undefined}>
              {azo ? 'Kabinetim' : 'A’zo bo‘lish'} <span className="ic"><Arrow /></span>
            </Link>
          </nav>
        </header>
      </div>
    </div>
  )
}
