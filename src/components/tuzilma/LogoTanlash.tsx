'use client'

import { useEffect, useRef, useState } from 'react'

import { logoTayyorla } from './rasm'

const IZOH = { olindi: 'Orqa foni olib tashlandi. Logotip saytda shunday chiqadi.', shaffof: 'Logotipning foni shaffof, o‘zgartirilmadi.', murakkab: 'Foni bir xil rangda emas, shuning uchun olib tashlanmadi. Foni oq yoki shaffof PNG yuklasangiz, chiroyliroq chiqadi.', asl: 'Logotip o‘z holicha chiqadi.' } as const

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
      <span>Logotipi (ixtiyoriy)</span>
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
          <small className="az-izoh">{k ? IZOH[k.holat] : 'PNG yoki JPG. Orqa foni o‘zi olib tashlanadi, natijasini shu yerda ko‘rasiz.'}</small>
        </div>
      </div>
      <input ref={kirish} type="file" name="logo" hidden tabIndex={-1} aria-hidden="true" />
      {(nosoz || xato) && <em className="az-err" role="alert">{nosoz || xato}</em>}
    </div>
  )
}
