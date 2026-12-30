'use client'

import './eski-oyna.css'

import { useEffect, useRef, useState } from 'react'

import { ESKI_BELGI } from '@/lib/net'

/**
 * Sayt yangilangach, avval ochilgan sahifadagi shakl yuborilmaydi: qayta bosish yordam bermaydi. Qizil yozuvni ko‘pchilik
 * payqamaydi, shu sababli oyna chiqadi va bitta tugma bilan sahifani yangilaydi. Uni lib/net.ts dagi safeCall chaqiradi.
 */
export function EskiOyna() {
  const el = useRef<HTMLDialogElement>(null)
  const [saqlangan, setSaqlangan] = useState(false)
  const [band, setBand] = useState(false)
  useEffect(() => {
    const h = () => {
      const d = el.current
      if (!d || d.open) return
      // matnlari shu oynada saqlanadigan shakl (lib/shakl.ts, useQoralama)
      setSaqlangan(!!document.querySelector('form[data-qoralama]'))
      d.showModal()
    }
    window.addEventListener(ESKI_BELGI, h)
    return () => window.removeEventListener(ESKI_BELGI, h)
  }, [])
  return (
    <dialog ref={el} className="eski-oyna" aria-labelledby="eski-oyna-t" aria-describedby="eski-oyna-m">
      <h2 id="eski-oyna-t">Sayt yangilandi</h2>
      <p id="eski-oyna-m">
        Amal bajarilmadi, chunki bu sahifa eskirgan. Sahifani yangilab, qaytadan urinib ko‘ring.{' '}
        {saqlangan ? 'Yozgan matnlaringiz saqlanadi. Tanlovlar, sana va suratni qayta kiritish kerak bo‘ladi.' : 'Yozgan matningiz bo‘lsa, avval oynani yopib, undan nusxa oling.'}
      </p>
      <div>
        <button
          type="button"
          autoFocus
          disabled={band}
          onClick={() => {
            setBand(true)
            window.location.reload()
          }}
        >
          {band ? 'Yangilanmoqda…' : 'Sahifani yangilash'}
        </button>
        <button type="button" className="is-oq" onClick={() => el.current?.close()}>
          Yopish
        </button>
      </div>
    </dialog>
  )
}
