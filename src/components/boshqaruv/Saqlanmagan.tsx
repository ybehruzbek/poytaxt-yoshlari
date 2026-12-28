'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

/** Dasturiy o‘tish (⌘K) oldidan so‘raladi: saqlanmagan matn bor bo‘lsa, o‘tish to‘xtatiladi va ogohlantirish oynasi chiqadi */
export const otsaBoladi = (href: string) => window.dispatchEvent(new CustomEvent('bq:otish', { detail: href, cancelable: true }))

const ORQAGA = 'orqaga'

/**
 * Saqlanmagan o‘zgarish bilan sahifadan chiqishda ogohlantirish: varaqni yopish (beforeunload), ichki havolalar,
 * ⌘K va brauzerning “orqaga” tugmasi. Sayt ichidagi o‘tishlarda beforeunload ishlamaydi.
 */
export function Saqlanmagan({ dirty }: { dirty: boolean }) {
  const router = useRouter()
  const [qayerga, setQayerga] = useState<string | null>(null)
  const qolish = useRef<HTMLButtonElement>(null)
  const belgi = useRef(false) // “orqaga” bosilganini sezish uchun tarixga shu sahifaning o‘zi yana bir marta qo‘shiladi
  const ruxsat = useRef(false)

  useEffect(() => {
    if (!dirty) return
    const yop = (e: BeforeUnloadEvent) => {
      if (!ruxsat.current) e.preventDefault()
    }
    const bos = (e: MouseEvent) => {
      if (ruxsat.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element).closest?.('a')
      if (!a?.href || a.target === '_blank' || a.hasAttribute('download') || a.origin !== window.location.origin) return
      if (a.pathname === window.location.pathname && a.search === window.location.search) return
      e.preventDefault()
      e.stopPropagation()
      setQayerga(a.pathname + a.search + a.hash)
    }
    const ot = (e: Event) => {
      if (ruxsat.current) return
      e.preventDefault()
      setQayerga((e as CustomEvent<string>).detail)
    }
    if (!belgi.current) {
      belgi.current = true
      window.history.pushState(null, '', window.location.href)
    }
    const orqa = () => {
      if (ruxsat.current) return
      window.history.pushState(null, '', window.location.href)
      setQayerga(ORQAGA)
    }
    window.addEventListener('beforeunload', yop)
    window.addEventListener('click', bos, true)
    window.addEventListener('bq:otish', ot)
    window.addEventListener('popstate', orqa)
    return () => {
      window.removeEventListener('beforeunload', yop)
      window.removeEventListener('click', bos, true)
      window.removeEventListener('bq:otish', ot)
      window.removeEventListener('popstate', orqa)
    }
  }, [dirty])

  useEffect(() => {
    if (qayerga) qolish.current?.focus()
  }, [qayerga])

  if (!qayerga || !dirty) return null
  return (
    <div className="dlg" role="alertdialog" aria-modal="true" aria-labelledby="sq-t" aria-describedby="sq-m" onMouseDown={(e) => e.target === e.currentTarget && setQayerga(null)} onKeyDown={(e) => e.key === 'Escape' && setQayerga(null)}>
      <div className="dlg__box dlg__sq">
        <h2 id="sq-t">Saqlanmagan o‘zgarishlar bor</h2>
        <p id="sq-m">Sahifadan chiqsangiz, saqlanmagan matn yo‘qoladi.</p>
        <div>
          <button ref={qolish} type="button" className="btn btn-primary" onClick={() => setQayerga(null)}>
            Sahifada qolish
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              ruxsat.current = true
              if (qayerga === ORQAGA) window.history.go(-2)
              else if (qayerga.startsWith('/boshqaruv')) router.push(qayerga)
              else window.location.assign(qayerga)
            }}
          >
            Saqlamasdan chiqish
          </button>
        </div>
      </div>
    </div>
  )
}
