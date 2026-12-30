'use client'

import { useId, useMemo, useRef, useState } from 'react'

import { OTT_BOSHQA_NOMI } from '@/config/ottlar'
import { TUMANLAR } from '@/config/tumanlar'
import { ISH_TURI, ishJoyi, SOHALAR } from '@/lib/ish-joyi'
import { BAND, type Band, type Jins, JINS, XORIJ } from '@/lib/shaxs'

import { Qidiruv } from './Qidiruv'

export type Hudud = { hudud: string; ott: string[] }

const MATN = {
  talaba: { hudud: 'Oliy ta’lim tashkiloti joylashgan hudud', nom: 'Oliy ta’lim tashkilotining to‘liq nomi', ph: '' },
  oquvchi: { hudud: 'Ta’lim muassasasi joylashgan hudud', nom: 'Maktab, litsey, kollej yoki texnikum nomi', ph: '17-maktab' },
  ishlaydi: { hudud: 'Ish joyi joylashgan hudud', nom: '', ph: '' },
} as const

/**
 * O‘qish yoki ish joyi. Talaba OTTni respublika ro‘yxatidan (hudud bo‘yicha toraytirib), o‘quvchi muassasani tuman
 * ro‘yxatidan qidirib tanlaydi; ishlaydigan odam hududni tanlab, nomni yozadi. Serverda: lib/joy.ts.
 */
export function JoyMaydoni({ ottlar, err, tozala }: { ottlar: Hudud[]; err?: string; tozala: () => void }) {
  const [band, setBand] = useState<Band | ''>('')
  const [v, setV] = useState('')
  const [hudud, setHudud] = useState('')
  // tuman tanlangach shu yerdagi muassasalar keladi: null — hali tanlanmagan yoki yuklanmoqda, bo‘sh — nom qo‘lda yoziladi
  const [tuman, setTuman] = useState('')
  const [muassasa, setMuassasa] = useState<string[] | null>(null)
  const sorov = useRef('')
  const [takliflar, setTakliflar] = useState<string[]>([])
  const id = useId()
  const variantlar = useMemo(
    () => ottlar.filter((x) => !hudud || x.hudud === hudud).flatMap((x) => x.ott.map((o) => ({ v: o, izoh: hudud ? undefined : x.hudud, soz: OTT_BOSHQA_NOMI[o]?.join(' ') }))),
    [ottlar, hudud],
  )
  const hududlar = useMemo(() => [...ottlar.map((x) => ({ v: x.hudud })), ...(band && band !== 'talaba' ? [{ v: XORIJ }] : [])], [ottlar, band])
  const inv = err ? true : undefined
  const talaba = band === 'talaba'
  const M = band ? MATN[band] : null
  const tumanli = band === 'oquvchi' && !!TUMANLAR[hudud]
  const royxatli = tumanli && !!muassasa?.length
  const maktablar = useMemo(() => (muassasa ?? []).map((x) => ({ v: x })), [muassasa])
  const tumanTanla = (t: string) => {
    setTuman(t)
    setMuassasa(null)
    setV('')
    tozala()
    sorov.current = t
    if (t)
      fetch(`/api/muassasalar?${new URLSearchParams({ hudud, tuman: t })}`)
        .then((r) => r.json())
        .catch(() => [])
        .then((l: unknown) => sorov.current === t && setMuassasa(Array.isArray(l) ? l : []))
  }

  const almash = (b: Band) => {
    setBand(b)
    setV('')
    setHudud('')
    tumanTanla('')
    setTakliflar([])
    tozala()
    if (b === 'oquvchi')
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
              else tumanTanla('')
            }}
          />
        </div>
      )}
      {tumanli && (
        <div className="az-field">
          <label htmlFor={`${id}-t2`}>
            <span>
              Tuman yoki shahar <i aria-hidden="true">*</i>
            </span>
          </label>
          <Qidiruv key={hudud} id={`${id}-t2`} name="tuman" variantlar={TUMANLAR[hudud].map((v) => ({ v }))} belgi="Tanlang yoki nomini yozing" xato={!!err && !tuman} onTanla={tumanTanla} />
        </div>
      )}
      {tumanli && !!tuman && !muassasa && <p className="az-izoh" role="status">Muassasalar ro‘yxati yuklanmoqda…</p>}
      {royxatli && (
        <div className="az-field">
          <label htmlFor={`${id}-m`}>
            <span>
              Maktab, litsey yoki texnikum <i aria-hidden="true">*</i>
            </span>
          </label>
          <Qidiruv
            key={`${hudud}-${tuman}`}
            id={`${id}-m`}
            name="place"
            variantlar={maktablar}
            boshqa="Ro‘yxatda yo‘q, nomini yozaman"
            belgi="Raqami yoki nomini yozing"
            xato={!!err && v !== 'boshqa'}
            onTanla={(x) => {
              setV(x)
              tozala()
            }}
          />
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
          {!v && <small className="az-izoh">Harbiy va huquq-tartibot ta’lim muassasalarining kursantlari ham shu yerdan tanlaydi.</small>}
        </div>
      )}
      {band === 'ishlaydi' && <IshJoyi err={err} tozala={tozala} />}
      {M && band !== 'ishlaydi' && (talaba || royxatli ? v === 'boshqa' : !tumanli || !!muassasa) && (
        <label className="az-field">
          <span>
            {M.nom} <i aria-hidden="true">*</i>
          </span>
          {!talaba && !royxatli && <input type="hidden" name="place" value="boshqa" />}
          <input key={band} name="placeOther" required maxLength={200} placeholder={M.ph || undefined} list={takliflar.length ? `${id}-t` : undefined} autoComplete="off" aria-invalid={inv} />
          {talaba && <small className="az-izoh">Nomi ro‘yxatdan topilmasa, guvohnoma ma’lumotlaringiz tekshirilgach beriladi.</small>}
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

/** Ustida qisqa nomi (guvohnomaga shu yoziladi), ostida tasniflagichdagi rasmiy nomi */
const SOHA_VARIANT = SOHALAR.map((x) => {
  const t = x.qisqa[0].toLocaleUpperCase('uz') + x.qisqa.slice(1)
  return { v: x.v, t, izoh: t === x.t ? undefined : x.t, soz: `${x.seksiya} ${x.soz ?? ''}` }
})
/** Ish joyi: turi va sohasi tasniflagichdan tanlanadi, nomi yoziladi. Guvohnomadagi yozuv shu yerning o‘zida ko‘rinadi */
function IshJoyi({ err, tozala }: { err?: string; tozala: () => void }) {
  const id = useId()
  const [tur, setTur] = useState('')
  const [nom, setNom] = useState('')
  const [soha, setSoha] = useState('')
  const t = ISH_TURI.find((x) => x.v === tur)
  const yozuv = ishJoyi(tur, nom, soha)
  return (
    <>
      <div className="az-field">
        <label htmlFor={`${id}-t`}>
          <span>
            Tashkilot turi <i aria-hidden="true">*</i>
          </span>
        </label>
        <Qidiruv id={`${id}-t`} name="ishTuri" variantlar={ISH_TURI} belgi="Tanlang yoki yozing" xato={!!err && !tur} onTanla={(x) => (setTur(x), tozala())} />
      </div>
      {!t?.nomsiz && (
        <label className="az-field">
          <span>
            Tashkilot nomi <i aria-hidden="true">*</i>
          </span>
          <input name="placeOther" required maxLength={120} value={nom} placeholder="Masalan: Toshkent metropoliteni" autoComplete="organization" aria-invalid={err && nom.trim().length < 2 ? true : undefined} onChange={(e) => (setNom(e.target.value), tozala())} />
          <small className="az-izoh">Faqat nomini yozing, qo‘shtirnoq va turi o‘zi qo‘shiladi.</small>
        </label>
      )}
      <div className="az-field">
        <label htmlFor={`${id}-s`}>
          <span>
            Faoliyat sohasi <i aria-hidden="true">*</i>
          </span>
        </label>
        <Qidiruv id={`${id}-s`} name="ishSohasi" variantlar={SOHA_VARIANT} belgi="Tanlang yoki yozing" xato={!!err && !soha} onTanla={(x) => (setSoha(x), tozala())} />
      </div>
      {yozuv && (
        <p className="az-ishjoy" role="status">
          <span>Guvohnomada shunday yoziladi</span>
          <b>{yozuv}</b>
        </p>
      )}
    </>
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
