'use client'

import { useState } from 'react'

import type { OfficerField } from '@/app/(frontend)/actions/officer'
import { YONALISHLAR } from '@/lib/guvohnoma/kengash-nomi'
import { FAKULTET_MAX, type Lavozim } from '@/lib/guvohnoma/lavozim'

type P = { post: Lavozim | ''; setPost: (p: Lavozim | '') => void; err: (f: OfficerField) => string | undefined; tozala: (f: OfficerField) => void }
type Tur = 'yetakchi' | 'yonalish' | 'fakultet'

/** Faoliyat turi ro‘yxatdan tanlanadi: yetakchi, yo‘nalish yoki fakultet koordinatori → fakultetda bosh yoki yo‘nalish koordinatori → yo‘nalish nomi */
export function FaoliyatTuri({ post, setPost, err, tozala }: P) {
  const [tur, setTur] = useState<Tur | ''>('')
  const [yon, setYon] = useState('')

  const tanla = (p: Lavozim | '') => {
    setPost(p)
    setYon('')
    tozala('post')
  }
  const xato = (f: OfficerField) => err(f) && <small className="az-err">{err(f)}</small>
  const royxat = (maydon: OfficerField, nom: string, sarlavha: string, l: readonly (readonly [string, string])[], v: string, onTanla: (v: string) => void) => (
    <label className="az-field" data-maydon={maydon}>
      <span>
        {sarlavha} <i aria-hidden="true">*</i>
      </span>
      <select name={nom} value={v} onChange={(e) => onTanla(e.target.value)} aria-invalid={err(maydon) && !v ? true : undefined}>
        <option value="" disabled>
          Tanlang
        </option>
        {l.map(([k, t]) => (
          <option key={k} value={k}>
            {t}
          </option>
        ))}
      </select>
      {!v && xato(maydon)}
    </label>
  )

  return (
    <>
      <input type="hidden" name="post" value={post} />
      {royxat('post', 'tur', 'Faoliyat turi', [['yetakchi', 'Yoshlar yetakchisi'], ['yonalish', 'Yo‘nalish koordinatori'], ['fakultet', 'Fakultet koordinatori']], tur, (v) => {
        setTur(v as Tur)
        tanla(v === 'fakultet' ? '' : (v as Lavozim))
      })}

      {tur === 'fakultet' && (
        <>
          <label className="az-field">
            <span>
              Fakultet nomi <i aria-hidden="true">*</i>
            </span>
            <input name="faculty" maxLength={FAKULTET_MAX} placeholder="Menejment fakulteti" aria-invalid={err('faculty') ? true : undefined} />
            {xato('faculty')}
          </label>
          {royxat('post', 'fakultetTuri', 'Fakultetdagi faoliyat turi', [['fakultet', 'Fakultet bosh koordinatori'], ['fakyonalish', 'Fakultet yo‘nalish koordinatori']], post, (v) => tanla(v as Lavozim))}
        </>
      )}

      {(post === 'yonalish' || post === 'fakyonalish') &&
        royxat('direction', 'direction', 'Yo‘nalishi', [...YONALISHLAR.map((y) => [y, y] as const), ['boshqa', 'Boshqa yo‘nalish']], yon, (v) => {
          setYon(v)
          tozala('direction')
        })}
      {yon === 'boshqa' && (
        <label className="az-field">
          <span>
            Yo‘nalish nomi <i aria-hidden="true">*</i>
          </span>
          <input name="directionOther" maxLength={FAKULTET_MAX} placeholder="Ekologiya va yashil hudud" aria-invalid={err('direction') ? true : undefined} />
          <small className="az-izoh">“Yo‘nalishi” va “koordinatori” so‘zlarisiz yozing.</small>
          {xato('direction')}
        </label>
      )}
    </>
  )
}
