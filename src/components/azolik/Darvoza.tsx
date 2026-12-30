'use client'

import Link from 'next/link'
import { type ReactNode, useEffect, useState } from 'react'

import { SHAKL_KALITI } from '@/lib/tgchat/sahifa'

/** Yetakchi arizasi oldidan savol: oddiy a’zo adashib bu arizani to‘ldirmasin */
export function Darvoza({ azoHref, children }: { azoHref: string; children: ReactNode }) {
  const [ochiq, setOchiq] = useState(false)
  // botdagi “Guvohnoma arizasini ochish” tugmasi: savol berib bo‘lingan
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- manzilning # qismi faqat brauzerda ma’lum
    if (SHAKL_KALITI.test(window.location.hash)) setOchiq(true)
  }, [])
  if (ochiq) return children
  return (
    <div className="az-form az-darvoza">
      <h2 className="az-form-title">Siz yoshlar yetakchisi yoki koordinatormisiz?</h2>
      <p>Bu ariza faqat oliy ta’lim tashkilotida saylangan yoshlar yetakchilari hamda yo‘nalish va fakultet koordinatorlari uchun. Koordinatorning arizasini avval yoshlar yetakchisi, so‘ng Kengash tasdiqlaydi.</p>
      <button type="button" className="btn btn-primary" onClick={() => setOchiq(true)}>
        Ha, ariza topshirish
      </button>
      <Link href={azoHref} className="btn btn-ghost">
        Yo‘q, a’zolikka ariza
      </Link>
    </div>
  )
}
