'use client'

import { useId, useMemo, useState } from 'react'

import { TUMANLAR } from '@/config/tumanlar'
import { BAND, type Band, type Jins, JINS, XORIJ } from '@/lib/shaxs'

import { Qidiruv } from './Qidiruv'

export type Hudud = { hudud: string; ott: string[] }

const MATN = {
  talaba: { hudud: 'Oliy ta’lim tashkiloti joylashgan hudud', nom: 'Oliy ta’lim tashkilotining to‘liq nomi', ph: '' },
  oquvchi: { hudud: 'Ta’lim muassasasi joylashgan hudud', nom: 'Maktab, litsey, kollej yoki texnikum nomi', ph: '17-maktab' },
  ishlaydi: { hudud: 'Ish joyi joylashgan hudud', nom: 'Korxona yoki tashkilot nomi', ph: 'Toshkent metropoliteni' },
} as const

/**
 * O‘qish yoki ish joyi. Talaba OTTni respublika ro‘yxatidan (hudud bo‘yicha toraytirib) qidirib tanlaydi; o‘quvchi va
 * ishlaydigan odam hududni tanlab, nomni yozadi. Serverda: lib/joy.ts.
 */
export function JoyMaydoni({ ottlar, err, tozala }: { ottlar: Hudud[]; err?: string; tozala: () => void }) {
  const [band, setBand] = useState<Band | ''>('')
  const [v, setV] = useState('')
  const [hudud, setHudud] = useState('')
  const [takliflar, setTakliflar] = useState<string[]>([])
  const id = useId()
  const variantlar = useMemo(
    () => ottlar.filter((x) => !hudud || x.hudud === hudud).flatMap((x) => x.ott.map((o) => ({ v: o, izoh: hudud ? undefined : x.hudud }))),
    [ottlar, hudud],
  )
  const hududlar = useMemo(() => [...ottlar.map((x) => ({ v: x.hudud })), ...(band && band !== 'talaba' ? [{ v: XORIJ }] : [])], [ottlar, band])
  const inv = err ? true : undefined
  const talaba = band === 'talaba'
  const M = band ? MATN[band] : null

  const almash = (b: Band) => {
    setBand(b)
    setV('')
    setHudud('')
    setTakliflar([])
    tozala()
    if (b !== 'talaba')
      fetch(`/api/joylar?tur=${b}`)
        .then((r) => r.json())
        .then((l: string[]) => Array.isArray(l) && setTakliflar(l))
        .catch(() => {})
  }

  return (
    <div className="az-joy" data-maydon="place">
      <fieldset className="az-field">
        <legend>
          O‘qish yoki ish <i aria-hidden="true">*</i>
        </legend>
        <div className="az-tanlov is-uch">
          {BAND.map((b) => (
            <label key={b.v}>
              <input type="radio" name="band" value={b.v} checked={band === b.v} onChange={() => almash(b.v)} aria-invalid={inv && !band ? true : undefined} />
              <span>{b.shakl}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {M && (
        <div className="az-field">
          <label htmlFor={`${id}-h`}>
            <span>
              {M.hudud} {!talaba && <i aria-hidden="true">*</i>}
            </span>
          </label>
          <Qidiruv
            key={band}
            id={`${id}-h`}
            name="region"
            variantlar={hududlar}
            hammasi={talaba ? 'Barcha hududlar' : undefined}
            belgi={talaba ? undefined : 'Tanlang yoki hudud nomini yozing'}
            xato={!!err && !talaba && !hudud}
            onTanla={(x) => {
              setHudud(x)
              tozala()
              if (talaba) setV('') // tanlov boshqa hududniki bo‘lib qolmasin
            }}
          />
        </div>
      )}
      {band === 'oquvchi' && !!TUMANLAR[hudud] && (
        <div className="az-field">
          <label htmlFor={`${id}-t2`}>
            <span>
              Tuman yoki shahar <i aria-hidden="true">*</i>
            </span>
          </label>
          <Qidiruv key={hudud} id={`${id}-t2`} name="tuman" variantlar={TUMANLAR[hudud].map((v) => ({ v }))} belgi="Tanlang yoki nomini yozing" xato={!!err} onTanla={tozala} />
        </div>
      )}
      {talaba && (
        <div className="az-field">
          <label htmlFor={id}>
            <span>
              Oliy ta’lim tashkiloti <i aria-hidden="true">*</i>
            </span>
          </label>
          <Qidiruv
            key={hudud}
            id={id}
            name="place"
            variantlar={variantlar}
            boshqa="Ro‘yxatda yo‘q, nomini yozaman"
            xato={!!err && v !== 'boshqa'}
            onTanla={(x) => {
              setV(x)
              tozala()
            }}
          />
        </div>
      )}
      {M && (!talaba || v === 'boshqa') && (
        <label className="az-field">
          <span>
            {M.nom} <i aria-hidden="true">*</i>
          </span>
          {!talaba && <input type="hidden" name="place" value="boshqa" />}
          <input key={band} name="placeOther" required maxLength={200} placeholder={M.ph || undefined} list={takliflar.length ? `${id}-t` : undefined} autoComplete={band === 'ishlaydi' ? 'organization' : 'off'} aria-invalid={inv} />
          {talaba && <small className="az-izoh">Nomi ro‘yxatdan topilmasa, guvohnoma ma’lumotlaringiz tekshirilgach beriladi.</small>}
          {band === 'ishlaydi' && <small className="az-izoh">Hudud nomini emas, tashkilot nomini yozing.</small>}
          <datalist id={`${id}-t`}>
            {takliflar.map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        </label>
      )}
      {err && <small className="az-err">{err}</small>}
    </div>
  )
}

/** Jinsi: otasining ismidan (“o‘g‘li”, “qizi”) o‘zi belgilanadi, odam boshqasini tanlasa, tanlovi saqlanadi */
export function JinsMaydoni({ taxmin, err, tozala, onTanla }: { taxmin: Jins | null; err?: string; tozala: () => void; onTanla?: (j: Jins) => void }) {
  const [oz, setOz] = useState<Jins | null>(null)
  const j = oz ?? taxmin
  return (
    <fieldset className="az-field" data-maydon="gender">
      <legend>
        Jinsi <i aria-hidden="true">*</i>
      </legend>
      <div className="az-tanlov">
        {JINS.map((x) => (
          <label key={x.v}>
            <input
              type="radio"
              name="gender"
              value={x.v}
              checked={j === x.v}
              aria-invalid={err ? true : undefined}
              onChange={() => {
                setOz(x.v)
                onTanla?.(x.v)
                tozala()
              }}
            />
            <span>{x.t}</span>
          </label>
        ))}
      </div>
      {err && <small className="az-err">{err}</small>}
    </fieldset>
  )
}
