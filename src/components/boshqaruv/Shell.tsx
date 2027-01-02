'use client'

import { mosmi } from '@/lib/qidir'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { COLLAPSE_COOKIE, type CountKey, type MenuGroup, type MenuLink, type Pinned } from '@/lib/boshqaruv/menu'

import { qidir, type Topilma } from '@/lib/boshqaruv/qidiruv-actions'
import { chiqish } from '@/lib/boshqaruv/session'

import { Icon, type IconName } from './Icon'
import { AlifboTanlov } from '@/components/site/AlifboTanlov'
import { IzYozuvchi, Orqaga } from './Orqaga'
import { otsaBoladi } from './Saqlanmagan'
import { Xabar } from './Xabar'

type Props = {
  initialCollapsed: boolean
  menu: MenuGroup[]
  pinned: Pinned[]
  counts: Partial<Record<CountKey, number>>
  user: { name: string; initials: string; role: string }
  children: React.ReactNode
}


const isActive = (href: string, path: string) =>
  href === '/boshqaruv' ? path === href : path === href || path.startsWith(`${href}/`)

function NavLink({ l, path, children }: { l: MenuLink; path: string; children: React.ReactNode }) {
  const act = isActive(l.href, path)
  return (
    <Link href={l.href} className={act ? 'nav__a is-act' : 'nav__a'} aria-current={act ? 'page' : undefined} prefetch={!l.eski}>
      {children}
      {l.eski && (
        <span className="eski" title="Eski panelda ochiladi">
          <Icon name="ext" size={14} />
        </span>
      )}
    </Link>
  )
}

/** Menyu, yiğiş tugmasi, qidiruv oynasi va asosiy panel. Sahifalar öz sarlavhasini <Top/> bilan beradi. */
export function Shell({ initialCollapsed, menu, pinned, counts: serverdan, user, children }: Props) {
  // “Murojaatlar” oynasi navbatni o‘zi yangilab turadi: menyudagi son ham shu bilan birga o‘zgaradi
  const [navbat, setNavbat] = useState<{ n: number; asos: Props['counts'] } | null>(null)
  useEffect(() => {
    const h = (e: Event) => setNavbat({ n: Number((e as CustomEvent<number>).detail) || 0, asos: serverdan })
    window.addEventListener('bq:navbat', h)
    return () => window.removeEventListener('bq:navbat', h)
  }, [serverdan])
  const counts = navbat?.asos === serverdan && serverdan.appeals !== undefined ? { ...serverdan, appeals: navbat.n } : serverdan
  const path = usePathname()
  const [collapsed, setCollapsed] = useState(initialCollapsed)
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState(false)
  // boşqa sahifaga ötilganda telefondagi menyu yopiladi
  const [lastPath, setLastPath] = useState(path)
  if (path !== lastPath) {
    setLastPath(path)
    setOpen(false)
  }

  const toggle = () => {
    const next = !collapsed
    setCollapsed(next)
    const base = '/boshqaruv'
    document.cookie = [`${COLLAPSE_COOKIE}=${next ? '1' : '0'}`, `path=${base}`, 'max-age=31536000', 'samesite=lax'].join('; ')
  }

  const jami = (l: MenuLink[]) => l.reduce((n, x) => n + ((x.count && counts[x.count]) || 0), 0)

  // Burger tugmasi <Top/> içida — u şu hodisa orqali menyuni oçadi
  useEffect(() => {
    const h = () => setOpen((o) => !o)
    window.addEventListener('bq:menu', h)
    return () => window.removeEventListener('bq:menu', h)
  }, [])

  // menyu uzun: tanlangan bo‘lim ko‘rinib turadi
  const navEl = useRef<HTMLElement>(null)
  useEffect(() => {
    navEl.current?.querySelector('.is-act')?.scrollIntoView({ block: 'nearest' })
  }, [path])

  // ⌘K / Ctrl+K va “/” — qidiruv
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      const typing = t.closest('input, textarea, [contenteditable="true"]')
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault()
        setSearch(true)
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])


  const qidiruv = (
    <button className="search" type="button" onClick={() => (setOpen(false), setSearch(true))}>
      <Icon name="search" size={19} />
      <span>Ism, telefon yoki raqam</span>
      <kbd>⌘K</kbd>
    </button>
  )
  const xodim = (
    <div className="me">
      <span className="ava" aria-hidden="true">
        {user.initials}
      </span>
      <Link href="/boshqaruv/hisob" className="me__t" title="Hisobim">
        <b>{user.name}</b>
        <small>{user.role}</small>
      </Link>
      <form action={chiqish}>
        <button type="submit" title="Chiqish">
          <Icon name="logout" size={20} />
        </button>
      </form>
    </div>
  )
  // telefonda pastki qator: rolning uch asosiy bo‘limi, qolgani menyuda
  const bandlar = menu.flatMap((g) => g.items)
  const kiruvchi = bandlar.some((x) => x.href === '/boshqaruv/suhbatlar')
  const arizalar = bandlar.find((x) => x.t === 'Arizalar')?.sub ?? []
  const past: { t: string; href: string; asos?: string; icon: IconName; n: number }[] = [
    { t: 'Bugun', href: '/boshqaruv', icon: 'home', n: 0 },
    ...(kiruvchi
      ? [
          { t: 'Murojaatlar', href: '/boshqaruv/suhbatlar', icon: 'chat' as const, n: counts.appeals ?? 0 },
          { t: 'Arizalar', href: (arizalar.find((x) => x.count && counts[x.count]) ?? arizalar[0])?.href ?? '/boshqaruv', asos: '/boshqaruv/kiruvchi', icon: 'inbox' as const, n: jami(arizalar) },
        ]
      : [
          { t: 'Yangiliklar', href: '/boshqaruv/yangiliklar', icon: 'news' as const, n: 0 },
          { t: 'Materiallar', href: '/boshqaruv/materiallar', icon: 'upload' as const, n: counts['org-materials'] ?? 0 },
        ]),
  ]

  return (
    <div className={open ? 'bq is-menu' : 'bq'} data-collapsed={collapsed ? '1' : '0'} onClick={(e) => {
      if (open && !(e.target as HTMLElement).closest('.side, .burger, .pastki button')) setOpen(false)
    }}>
      <aside className="side" aria-label="Asosiy menyu">
        <div className="brand">
          <img className="brand__logo" src="/img/logo-uz.webp" width={322} height={180} alt="O‘zbekiston yoshlar ittifoqi Toshkent shahar hududiy Kengashi" />
          <img className="brand__belgi" src="/icon-192.png" width={192} height={192} alt="" />
          <b className="brand__t">Boshqaruv paneli</b>
          <button className="collapse" type="button" onClick={toggle} title={collapsed ? 'Menyuni yoyish' : 'Menyuni yig‘ish'}>
            <Icon name="layout" size={18} />
          </button>
        </div>

        <nav className="nav" aria-label="Bo‘limlar" ref={navEl}>
          {menu.map((grp, gi) => (
            <div className="nav__grp" key={grp.t ?? gi}>
              {grp.t && <p className="nav__lbl">{grp.t}</p>}
              {grp.items.map((it) =>
                it.sub ? (
                  <details key={it.t} open={it.sub.some((s) => isActive(s.href, path)) || undefined}>
                    {/* yig‘ilgan menyuda papka ichi ko‘rinmaydi: bosilganda menyu yoyiladi */}
                    <summary title={it.t} onClick={() => collapsed && toggle()}>
                      <Icon name={it.icon} />
                      <span className="nav__t">{it.t}</span>
                      {jami(it.sub) > 0 && (
                        <>
                          <span className="cnt">{jami(it.sub)}</span>
                          <span className="dot-cnt" />
                        </>
                      )}
                      <Icon name="chev" size={16} className="chev" />
                    </summary>
                    <div className="sub">
                      {it.sub.map((s) => (
                        <NavLink key={s.href} l={s} path={path}>
                          <span className="nav__t">{s.t}</span>
                          {s.count && counts[s.count] ? <span className="cnt">{counts[s.count]}</span> : null}
                        </NavLink>
                      ))}
                    </div>
                  </details>
                ) : (
                  <NavLink key={it.href} l={it} path={path}>
                    <Icon name={it.icon} />
                    <span className="nav__t">{it.t}</span>
                    {it.count && counts[it.count] ? (
                      <>
                        <span className="cnt">{counts[it.count]}</span>
                        <span className="dot-cnt" />
                      </>
                    ) : null}
                  </NavLink>
                ),
              )}
            </div>
          ))}

          {pinned.length > 0 && (
            <>
              <div className="divider" />
              <p className="nav__lbl">Mahkamlangan</p>
              {pinned.map((p) => (
                <Link key={p.href} href={p.href} className="pin" prefetch={false} title={p.t}>
                  <span className="letter">{p.t[0]}</span>
                  <span className="nav__t">{p.t}</span>
                </Link>
              ))}
            </>
          )}
        </nav>

        <div className="side__past">
          {qidiruv}
          <AlifboTanlov />
          {xodim}
        </div>
      </aside>

      <main className="main">
        <Suspense fallback={null}><IzYozuvchi /></Suspense>
        <div className="bar">
          {qidiruv}
          <AlifboTanlov />
          {xodim}
        </div>
        {children}
      </main>
      <nav className="pastki" aria-label="Asosiy bo‘limlar">
        {past.map((x) => (
          <Link key={x.href} href={x.href} aria-current={isActive(x.asos ?? x.href, path) && !open ? 'page' : undefined} prefetch={false}>
            <i>
              <Icon name={x.icon} size={23} />
            </i>
            {x.t}
            {x.n > 0 && <em>{x.n > 99 ? '99+' : x.n}</em>}
          </Link>
        ))}
        <button type="button" aria-expanded={open} onClick={(e) => (e.stopPropagation(), setOpen((o) => !o))}>
          <i>
            <Icon name="menu" size={23} />
          </i>
          Menyu
        </button>
      </nav>
      <Xabar />

      {search && <SearchDialog menu={menu} pinned={pinned} onClose={() => setSearch(false)} />}
    </div>
  )
}

/** Strelka bilan tanlangan qator ro‘yxatda ko‘rinib turadi */
const korsat = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' })

/** Menyu böyiça tezkor qidiruv: bölim nomini yozib, Enter bilan oçiladi */
function SearchDialog({ menu, pinned, onClose }: { menu: MenuGroup[]; pinned: Pinned[]; onClose: () => void }) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const ref = useRef<HTMLInputElement>(null)

  const all = useMemo(() => {
    const out: { t: string; grp: string; href: string }[] = []
    for (const g of menu)
      for (const it of g.items) {
        if (it.sub) for (const s of it.sub) out.push({ t: s.t, grp: it.t, href: s.href })
        else out.push({ t: it.t, grp: g.t ?? '', href: it.href })
      }
    for (const p of pinned) if (!out.some((o) => o.href === p.href)) out.push({ t: p.t, grp: 'Mahkamlangan', href: p.href })
    return out
  }, [menu, pinned])

  // bo‘lim nomlari darhol, odam va yozuvlar esa serverdan: 250 ms kutib so‘raladi
  const [topildi, setTopildi] = useState<{ q: string; l: Topilma[] }>({ q: '', l: [] })
  const izla = q.trim()
  useEffect(() => {
    if (izla.length < 3) return
    let bekor = false
    const t = window.setTimeout(async () => {
      const l = await qidir(izla).catch(() => [])
      if (!bekor) setTopildi({ q: izla, l })
    }, 250)
    return () => {
      bekor = true
      window.clearTimeout(t)
    }
  }, [izla])
  const kutilmoqda = izla.length >= 3 && topildi.q !== izla
  const list = useMemo<{ t: string; grp: string; href: string; izoh?: string }[]>(() => [...all.filter((a) => mosmi(q, a.t, a.grp)), ...(izla.length >= 3 && topildi.q === izla ? topildi.l : [])], [q, all, izla, topildi])

  useEffect(() => ref.current?.focus(), [])

  const go = useCallback(
    (href: string) => {
      onClose()
      if (otsaBoladi(href)) router.push(href)
    },
    [onClose, router],
  )

  return (
    <div className="dlg" role="dialog" aria-modal="true" aria-label="Qidiruv" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dlg__box">
        <label className="dlg__in">
          <Icon name="search" />
          <input
            ref={ref}
            value={q}
            role="combobox"
            aria-label="Odam, guvohnoma, murojaat, yangilik yoki bo‘lim bo‘yicha qidirish"
            aria-expanded={list.length > 0}
            aria-controls="dlg-list"
            aria-autocomplete="list"
            aria-activedescendant={list[i] ? `dlg-o${i}` : undefined}
            autoComplete="off"
            placeholder="Ism, telefon, guvohnoma raqami, bo‘lim…"
            onChange={(e) => {
              setQ(e.target.value)
              setI(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose()
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setI((x) => Math.min(x + 1, list.length - 1))
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault()
                setI((x) => Math.max(x - 1, 0))
              }
              if (e.key === 'Enter' && list[i]) {
                e.preventDefault() // aks holda shu bosish ochilgan ogohlantirish oynasidagi tugmani ham bosadi
                go(list[i].href)
              }
            }}
          />
          <kbd>Esc</kbd>
        </label>
        {list.length === 0 && (
          <p className="empty dlg__yoq" role="status">
            {kutilmoqda ? 'Qidirilmoqda…' : 'Hech narsa topilmadi'}
          </p>
        )}
        <ul className="dlg__list" id="dlg-list" role="listbox" aria-label="Bo‘limlar" hidden={list.length === 0}>
          {list.map((a, k) => (
            <li key={`${a.grp}-${a.href}`} role="presentation">
              <button type="button" id={`dlg-o${k}`} role="option" aria-selected={k === i} tabIndex={-1} ref={k === i ? korsat : undefined} className={k === i ? 'is-act' : undefined} onMouseEnter={() => setI(k)} onClick={() => go(a.href)}>
                <b>
                  {a.t}
                  {a.izoh && <small>{a.izoh}</small>}
                </b>
                <span>{a.grp}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/** Sahifa tepasidagi panel: yöl, sarlavha, izoh va amallar */
export function Top({
  title,
  sub,
  crumbs,
  keng,
  children,
}: {
  title: React.ReactNode
  sub?: React.ReactNode
  crumbs?: { t: string; href?: string }[]
  /** telefonda tugmalar matni bilan sarlavha ostida turadi */
  keng?: boolean
  children?: React.ReactNode
}) {
  return (
    <header className={keng ? 'top is-keng' : 'top'}>
      <button className="burger" type="button" aria-label="Menyuni ochish" onClick={() => window.dispatchEvent(new Event('bq:menu'))}>
        <Icon name="menu" />
      </button>
      <Orqaga yuqori={crumbs?.filter((c) => c.href).at(-1)?.href} />
      <div className="top__t">
        {crumbs && crumbs.length > 0 && (
          <nav className="crumbs" aria-label="Yo‘l">
            {crumbs.map((c, k) => (
              <span key={k} style={{ display: 'contents' }}>
                {k > 0 && <Icon name="chev" size={14} />}
                {c.href ? <Link href={c.href}>{c.t}</Link> : <span>{c.t}</span>}
              </span>
            ))}
          </nav>
        )}
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children && <div className="top__end">{children}</div>}
    </header>
  )
}
