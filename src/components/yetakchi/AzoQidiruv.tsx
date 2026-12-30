'use client'

import { usePathname, useRouter } from 'next/navigation'
import { type ReactNode, useEffect, useRef, useTransition } from 'react'

/** A’zolar qidiruvi: yozish to‘xtagach yoki filtr tanlangach ro‘yxat o‘zi yangilanadi. JavaScriptsiz ham “Qidirish” bilan ishlaydi */
export function AzoQidiruv({ children }: { children: ReactNode }) {
  const router = useRouter()
  const path = usePathname()
  const el = useRef<HTMLFormElement>(null)
  const kutish = useRef(0)
  const [pending, start] = useTransition()
  useEffect(() => () => window.clearTimeout(kutish.current), [])
  const yubor = () => {
    if (!el.current) return
    const q = new URLSearchParams()
    for (const [k, v] of new FormData(el.current)) if (typeof v === 'string' && v.trim()) q.set(k, v.trim())
    const s = q.toString()
    start(() => router.replace(`${path}${s ? `?${s}` : ''}`, { scroll: false }))
  }
  return (
    <form
      ref={el}
      className="yk-izla"
      action={path}
      aria-busy={pending}
      onSubmit={(e) => (e.preventDefault(), window.clearTimeout(kutish.current), yubor())}
      onChange={(e) => {
        window.clearTimeout(kutish.current)
        kutish.current = window.setTimeout(yubor, (e.target as unknown as HTMLElement).tagName === 'SELECT' ? 0 : 400)
      }}
    >
      {children}
    </form>
  )
}
