'use client'

import { useEffect, useRef, useState } from 'react'

import s from './SuratTanla.module.css'

/**
 * Surat tanlash tugmasi. Brauzerning o‘z tugmasi kompyuter tilida chiqadi (“Выберите файл”), shu sababli u yashiriladi,
 * o‘rnida saytimiz uslubidagi o‘zbekcha tugma, tanlangan suratning o‘zi va nomi turadi. Panel ham, yetakchi kabineti ham ishlatadi.
 */
export function SuratTanla({ name, tugma, onTanla }: { name?: string; /** shu bo‘limning tugma sinfi */ tugma: string; onTanla?: (f: File | null) => void }) {
  const el = useRef<HTMLInputElement>(null)
  const [x, setX] = useState<{ nom: string; src: string } | null>(null)
  useEffect(() => () => void (x && URL.revokeObjectURL(x.src)), [x])
  const qoy = (f: File | null) => {
    setX(f ? { nom: f.name, src: URL.createObjectURL(f) } : null)
    onTanla?.(f)
  }
  return (
    <div className={s.qator}>
      {/* eslint-disable-next-line @next/next/no-img-element -- brauzer xotirasidagi surat */}
      {x && <img className={s.surat} src={x.src} alt="Tanlangan surat" />}
      <label className={`${tugma} ${s.tugma}`}>
        {x ? 'Boshqa surat tanlash' : 'Surat tanlash'}
        <input ref={el} className={s.fayl} type="file" name={name} accept="image/jpeg,image/png,image/webp" onChange={(e) => qoy(e.target.files?.[0] ?? null)} />
      </label>
      <span className={s.nom} aria-live="polite">{x ? x.nom : 'Surat tanlanmagan'}</span>
      {x && (
        <button
          type="button"
          className={tugma}
          onClick={() => {
            if (el.current) el.current.value = ''
            qoy(null)
          }}
        >
          Olib tashlash
        </button>
      )}
    </div>
  )
}
