'use client'

import { useEffect, useRef, useState } from 'react'

import { logoTayyorla } from './rasm'

const IZOH = { olindi: 'Orqa foni olib tashlandi. Logotip saytda shunday chiqadi.', shaffof: 'Logotipning foni shaffof, o‘zgartirilmadi.', murakkab: 'Bu rasm suratga o‘xshaydi. Odam yoki tadbir surati bo‘lsa, boshqasini tanlang: bu yerga faqat tuzilma belgisi qo‘yiladi. Belgi bo‘lsa, foni oq yoki shaffof nusxasini yuklang.', asl: 'Logotip o‘z holicha chiqadi.' } as const

/** Qaysi rasm to‘g‘ri kelishi so‘zsiz ham tushunarli bo‘lsin: bitta to‘g‘ri va ikkita noto‘g‘ri namuna */
const NAMUNA = [
  { ha: true, t: 'Tuzilma belgisi', d: <><circle cx="32" cy="32" r="23" /><path d="M32 18l4.2 8.6 9.4 1.3-6.8 6.6 1.6 9.4L32 39.4l-8.4 4.5 1.6-9.4-6.8-6.6 9.4-1.3z" /></> },
  { ha: false, t: 'Odam surati', d: <><circle cx="32" cy="24" r="9" /><path d="M14 52c1-11 8-17 18-17s17 6 18 17" /></> },
  { ha: false, t: 'Tadbir surati yoki e’lon', d: <><rect x="10" y="14" width="44" height="36" rx="4" /><circle cx="22" cy="25" r="4" /><path d="m10 44 13-11 9 8 8-7 14 11" /></> },
]

/** Logotip yuklash: orqa foni o‘zi olib tashlanadi, natijasi yuborishdan oldin ko‘rinadi. Shakl bilan tayyor PNG ketadi (name=logo) */
export function LogoTanlash({ hozir, xato }: { /** hozirgi logotip manzili */ hozir?: string; xato?: string }) {
  const kirish = useRef<HTMLInputElement>(null)
  const [asl, setAsl] = useState<File | null>(null)
  const [fonsiz, setFonsiz] = useState(true)
  const [k, setK] = useState<{ url: string; holat: keyof typeof IZOH } | null>(null)
  const [nosoz, setNosoz] = useState('')
  useEffect(() => {
    if (!asl) return
    let bekor = false
    void logoTayyorla(asl, fonsiz)
      .then(({ fayl, holat }) => {
        if (bekor) return
        const d = new DataTransfer()
        d.items.add(fayl)
        if (kirish.current) kirish.current.files = d.files
        setNosoz('')
        setK((e) => (e && URL.revokeObjectURL(e.url), { url: URL.createObjectURL(fayl), holat }))
      })
      .catch(() => {
        if (bekor) return
        if (kirish.current) kirish.current.value = ''
        setK(null)
        setNosoz('Logotip ochilmadi. PNG yoki JPG rasm tanlang, tomoni kamida 100 piksel bo‘lsin.')
      })
    return () => {
      bekor = true
    }
  }, [asl, fonsiz])
  const rasm = k?.url ?? hozir
  return (
    <div className="az-field">
      <span>Logotipi (bo‘lsa)</span>
      <p className="az-izoh">Logotip — tuzilmangizning o‘z belgisi: nomi yoki ramzi chizilgan rasm.</p>
      <ul className="tz-namuna">
        {NAMUNA.map((x) => (
          <li key={x.t} className={x.ha ? 'is-ha' : undefined}>
            <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{x.d}</svg>
            <b>{x.ha ? 'Mos keladi' : 'Mos kelmaydi'}</b>
            <span>{x.t}</span>
          </li>
        ))}
      </ul>
      <div className="tz-logo">
        {rasm && (
          // eslint-disable-next-line @next/next/no-img-element -- brauzerda tayyorlangan rasm
          <img src={rasm} alt="Logotip ko‘rinishi" />
        )}
        <div>
          <label className="yk-t is-oq is-kich">
            {rasm ? 'Boshqasini tanlash' : 'Logotipni tanlash'}
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => e.target.files?.[0] && setAsl(e.target.files[0])} />
          </label>
          {asl && <label className="az-check"><input type="checkbox" checked={fonsiz} onChange={(e) => setFonsiz(e.target.checked)} /><span>Orqa fonini olib tashlash</span></label>}
          <small className={k?.holat === 'murakkab' ? 'az-izoh tz-ogoh' : 'az-izoh'} role="status">{k ? IZOH[k.holat] : 'PNG yoki JPG, tomoni kamida 100 piksel. Orqa foni o‘zi olib tashlanadi, natijasini shu yerda ko‘rasiz.'}</small>
        </div>
      </div>
      <p className="az-izoh">Logotipingiz bo‘lmasa, bu joyni bo‘sh qoldiring: o‘rniga yo‘nalishingiz belgisi chiqadi. Tadbir suratlarini guvohnoma olgandan keyin “Yangiliklar” bo‘limida joylaysiz.</p>
      <input ref={kirish} type="file" name="logo" hidden tabIndex={-1} aria-hidden="true" />
      {(nosoz || xato) && <em className="az-err" role="alert">{nosoz || xato}</em>}
    </div>
  )
}
