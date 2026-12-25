'use client'

import { useId, useMemo, useState } from 'react'

import { Qidiruv } from './Qidiruv'

export type Hudud = { hudud: string; ott: string[] }

/** O‘qish yoki ish joyi: butun respublika OTTlari ichidan qidirib tanlanadi; ro‘yxatda bo‘lmasa, nomi yoziladi */
export function JoyMaydoni({ ottlar, err, tozala }: { ottlar: Hudud[]; err?: string; tozala: () => void }) {
  const [v, setV] = useState('')
  const id = useId()
  const variantlar = useMemo(() => ottlar.flatMap((x) => x.ott.map((o) => ({ v: o, izoh: x.hudud }))), [ottlar])
  return (
    <div className="az-joy" data-maydon="place">
      <div className="az-field">
        <label htmlFor={id}>
          <span>
            O‘qish yoki ish joyi <i aria-hidden="true">*</i>
          </span>
        </label>
        <Qidiruv
          id={id}
          name="place"
          variantlar={variantlar}
          boshqa="Ro‘yxatda yo‘q: boshqa ta’lim muassasasi yoki ish joyi"
          xato={!!err && v !== 'boshqa'}
          onTanla={(x) => {
            setV(x)
            tozala()
          }}
        />
      </div>
      {v === 'boshqa' && (
        <label className="az-field">
          <span>
            Ta’lim muassasasi yoki ish joyining nomi <i aria-hidden="true">*</i>
          </span>
          <input name="placeOther" required maxLength={200} aria-invalid={err ? true : undefined} />
        </label>
      )}
      {err && <small className="az-err">{err}</small>}
    </div>
  )
}
