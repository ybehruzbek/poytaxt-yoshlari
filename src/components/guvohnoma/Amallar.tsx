'use client'

import { useState } from 'react'

/** Yuklab olish, storiga ulashish va sahifa havolasidan nusxa olish. `kabinet`: yetakchi kabinetida sahifa havolasi yo‘q, tugmalar kabinet uslubida */
export function Amallar({ asos, raqam, rahbar, kabinet, ru }: { ru?: boolean; asos: string; raqam: string; rahbar?: boolean; kabinet?: boolean }) {
  const [asosiy, oddiy] = kabinet ? ['yk-t', 'yk-t is-oq'] : ['btn btn-primary', 'btn btn-ghost']
  const [holat, setHolat] = useState<'' | 'tayyor' | 'nusxa' | 'xato'>('')

  /** Telefonda ulashish oynasi ochiladi (Instagram, Telegram), kompyuterda rasm yuklab olinadi */
  const stori = async () => {
    setHolat('tayyor')
    try {
      const r = await fetch(`${asos}/stori.jpg${ru ? '?til=ru' : ''}`)
      if (!r.ok) throw new Error(String(r.status))
      const b = await r.blob()
      const f = new File([b], `stories-${raqam}.jpg`, { type: 'image/jpeg' })
      if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f] }).catch((e: Error) => {
          if (e.name !== 'AbortError') throw e
        })
      } else {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(b)
        a.download = f.name
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
      }
      setHolat('')
    } catch {
      setHolat('xato')
    }
  }

  const nusxa = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href.split(/[?#]/)[0])
      setHolat('nusxa')
    } catch {
      setHolat('xato')
    }
  }

  return (
    <div className="gv-amal">
      <div className="gv-tugma">
        <a className={asosiy} href={`${asos}/guvohnoma.pdf?yuklash${ru ? '&til=ru' : ''}`} download>
          Karta uchun PDF
        </a>
        <a className={asosiy} href={`${asos}/guvohnoma-a4.pdf?yuklash${ru ? '&til=ru' : ''}`} download>
          A4 varaq uchun PDF
        </a>
        <button type="button" className={oddiy} onClick={stori} disabled={holat === 'tayyor'}>
          {holat === 'tayyor' ? 'Tayyorlanmoqda…' : 'Stories uchun rasm'}
        </button>
        {!kabinet && (
          <button type="button" className={oddiy} onClick={nusxa}>
            {holat === 'nusxa' ? 'Havola nusxalandi' : 'Sahifa havolasidan nusxa olish'}
          </button>
        )}
      </div>
      {holat === 'xato' && (
        <p className="gv-xato" role="alert">
          Amalni bajarib bo‘lmadi. Iltimos, birozdan keyin qayta urinib ko‘ring.
        </p>
      )}
      <p>
        Karta uchun PDF bosmaxonada yoki karta printerida, A4 varaq uchun PDF esa oddiy printerda chop etiladi. A4 varaqni 100% o‘lchamda, imkon bo‘lsa, qalin qog‘ozda chop eting, belgilar bo‘yicha qirqing va o‘rtasidan buking.
      </p>
      <p>Stories uchun rasmda {rahbar ? '' : 'tug‘ilgan sanangiz va '}guvohnoma raqamingiz ko‘rinadi. Uni ijtimoiy tarmoqqa joylashdan oldin shuni inobatga oling.</p>
      {!kabinet && <p>Bu sahifa faqat Sizga tegishli. Havolasini saqlab qo‘ying va begonalarga bermang: guvohnomangizni keyinchalik ham shu yerdan yuklab olasiz.</p>}
    </div>
  )
}
