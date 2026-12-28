'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import { xabarMuddati } from './amal'
import { Icon } from './Icon'

type X = { t: string; bad?: boolean; href?: string }

/** Natija xabari: keyingi yozuvga o‘tilganda ham ekranda qoladi. `href` — hozirgina o‘zgartirilgan yozuvga qaytish */
export const xabar = (t: string, bad?: boolean, href?: string) => window.dispatchEvent(new CustomEvent<X>('bq:xabar', { detail: { t, bad, href } }))

/** Karkasda bitta turadi (Shell.tsx) */
export function Xabar() {
  const [x, setX] = useState<X | null>(null)
  useEffect(() => {
    let k = 0
    const h = (e: Event) => {
      const d = (e as CustomEvent<X>).detail
      setX(d)
      window.clearTimeout(k)
      k = window.setTimeout(() => setX(null), xabarMuddati(d.t, d.href || d.t.length > 60 ? 7000 : 3500))
    }
    window.addEventListener('bq:xabar', h)
    return () => {
      window.removeEventListener('bq:xabar', h)
      window.clearTimeout(k)
    }
  }, [])
  if (!x) return null
  return (
    <div className={x.bad ? 'toast is-bad' : 'toast'} role="status">
      <Icon name={x.bad ? 'alert' : 'check'} size={18} />
      <span>{x.t}</span>
      {x.href && (
        <Link href={x.href} scroll={false} onClick={() => setX(null)}>
          Qaytib ochish
        </Link>
      )}
    </div>
  )
}
