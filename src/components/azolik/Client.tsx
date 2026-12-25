'use client'

import { useEffect, useRef, useState, useTransition } from 'react'

import { type MemberField, type MemberState, submitMembership } from '@/app/(frontend)/actions/membership'
import { FUQAROLIK } from '@/lib/guvohnoma/daraja'
import { NET_ERR, safeCall } from '@/lib/net'

import { TelegramTasdiq } from '../telegram/TelegramTasdiq'
import { SuratNamuna } from './SuratNamuna'

const MAX_YEAR = new Date().getFullYear() - 14
const MIN_YEAR = new Date().getFullYear() - 31
const YEARS = Array.from({ length: MAX_YEAR - MIN_YEAR + 1 }, (_, i) => MAX_YEAR - i)
const OYLAR = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
const ikki = (n: number) => String(n).padStart(2, '0')

/** Sana: kun, oy, yil alohida tanlanadi — telefonda qulay va hamma brauzerda bir xil */
export function SanaField({ err, name = 'birthDate', label = 'Tug‘ilgan sanasi', yillar = YEARS }: { err?: string; name?: string; label?: string; yillar?: number[] }) {
  const [k, setK] = useState('')
  const [o, setO] = useState('')
  const [y, setY] = useState('')
  const inv = err ? true : undefined
  return (
    <fieldset className="az-field az-sana" data-maydon={name}>
      <legend>
        {label} <i aria-hidden="true">*</i>
      </legend>
      <div>
        <select aria-label="Kun" value={k} onChange={(e) => setK(e.target.value)} aria-invalid={inv} autoComplete={name === 'birthDate' ? 'bday-day' : undefined}>
          <option value="" disabled>
            Kun
          </option>
          {Array.from({ length: 31 }, (_, i) => (
            <option key={i} value={ikki(i + 1)}>
              {i + 1}
            </option>
          ))}
        </select>
        <select aria-label="Oy" value={o} onChange={(e) => setO(e.target.value)} aria-invalid={inv} autoComplete={name === 'birthDate' ? 'bday-month' : undefined}>
          <option value="" disabled>
            Oy
          </option>
          {OYLAR.map((n, i) => (
            <option key={n} value={ikki(i + 1)}>
              {n}
            </option>
          ))}
        </select>
        <select aria-label="Yil" value={y} onChange={(e) => setY(e.target.value)} aria-invalid={inv} autoComplete={name === 'birthDate' ? 'bday-year' : undefined}>
          <option value="" disabled>
            Yil
          </option>
          {yillar.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </div>
      <input type="hidden" name={name} value={k && o && y ? `${y}-${o}-${k}` : ''} />
      {err && <small className="az-err">{err}</small>}
    </fieldset>
  )
}

/** Guvohnoma suratli yoki suratsiz: arizachining o‘zi tanlaydi */
export function SuratField({ err, majburiy }: { err?: string; majburiy?: boolean }) {
  const [suratli, setSuratli] = useState(true)
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url])
  return (
    <fieldset className="az-field az-surat" data-maydon="photo">
      <legend>{majburiy ? <>Surat <i aria-hidden="true">*</i></> : 'Guvohnoma ko‘rinishi'}</legend>
      {!majburiy && <div className="az-tanlov">
        <label>
          <input type="radio" name="suratli" value="ha" checked={suratli} onChange={() => setSuratli(true)} />
          <span>Suratli</span>
        </label>
        <label>
          <input type="radio" name="suratli" value="yoq" checked={!suratli} onChange={() => setSuratli(false)} />
          <span>Suratsiz</span>
        </label>
      </div>}
      {suratli && (
        <>
          <SuratNamuna />
          <label className={url ? 'az-yukla is-bor' : 'az-yukla'}>
            {/* eslint-disable-next-line @next/next/no-img-element -- brauzerdagi vaqtinchalik fayl */}
            {url && <img src={url} alt="Tanlangan surat, 3×4 nisbatda qirqilgan" />}
            <span>
              <b>{url ? 'Boshqa surat tanlash' : 'Suratni yuklash'}</b>
              <small>{url ? 'Guvohnomaga surat shu ko‘rinishda tushadi.' : 'JPG, PNG yoki WEBP, 8 MB gacha. Surat 3×4 nisbatda qirqiladi.'}</small>
            </span>
            <input
              type="file"
              name="photo"
              accept="image/jpeg,image/png,image/webp"
              aria-invalid={err ? true : undefined}
              onChange={(e) => {
                const f = e.target.files?.[0]
                setUrl(f ? URL.createObjectURL(f) : null)
              }}
            />
          </label>
        </>
      )}
      {err && <small className="az-err">{err}</small>}
    </fieldset>
  )
}

export type Hudud = { hudud: string; ott: string[] }

/** O‘qish yoki ish joyi: avval hudud, keyin shu hududdagi OTT; OTTda o‘qimaydiganlar nomini o‘zi yozadi */
function PlaceField({ ottlar, err }: { ottlar: Hudud[]; err?: string }) {
  const [h, setH] = useState('')
  const [v, setV] = useState('')
  const royxat = ottlar.find((x) => x.hudud === h)?.ott
  const inv = err ? true : undefined
  const ozi = h === 'boshqa' || v === 'boshqa'
  return (
    <div className="az-joy" data-maydon="place">
      <label className="az-field">
        <span>
          O‘qish joyi joylashgan hudud <i aria-hidden="true">*</i>
        </span>
        <select
          value={h}
          onChange={(e) => {
            setH(e.target.value)
            setV('')
          }}
          required
          aria-invalid={inv}
        >
          <option value="" disabled>
            Tanlang
          </option>
          {ottlar.map((x) => (
            <option key={x.hudud} value={x.hudud}>
              {x.hudud}
            </option>
          ))}
          <option value="boshqa">Boshqa ta’lim muassasasi yoki ish joyi</option>
        </select>
      </label>
      {royxat && (
        <label className="az-field">
          <span>
            Oliy ta’lim tashkiloti <i aria-hidden="true">*</i>
          </span>
          <select name="place" value={v} onChange={(e) => setV(e.target.value)} required aria-invalid={inv}>
            <option value="" disabled>
              Tanlang
            </option>
            {royxat.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
            <option value="boshqa">Ro‘yxatda yo‘q</option>
          </select>
        </label>
      )}
      {ozi && (
        <label className="az-field">
          <span>
            Ta’lim muassasasi yoki ish joyining nomi <i aria-hidden="true">*</i>
          </span>
          {h === 'boshqa' && <input type="hidden" name="place" value="boshqa" />}
          <input name="placeOther" required maxLength={200} aria-invalid={inv} />
        </label>
      )}
      {err && <small className="az-err">{err}</small>}
    </div>
  )
}

/* ---------------- Onlayn ariza ---------------- */
export function OnlineForm({ ottlar, ustavHref, guvohnomaHref }: { ottlar: Hudud[]; ustavHref: string; guvohnomaHref: string }) {
  const [state, setState] = useState<MemberState | null>(null)
  const [pending, start] = useTransition()
  const form = useRef<HTMLFormElement>(null)
  const err = (f: MemberField) => state?.errors?.[f]

  // xato bo‘lsa — birinchi noto‘g‘ri maydonga o‘tiladi
  const [yuborildi, setYuborildi] = useState(0)
  useEffect(() => {
    if (yuborildi) form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-xato]')?.focus()
  }, [yuborildi])

  const matn = (name: MemberField, label: string, o: { majburiy?: boolean; auto?: string; type?: string; max?: number; ph?: string } = {}) => (
    <label className="az-field">
      <span>
        {label} {o.majburiy !== false && <i aria-hidden="true">*</i>}
      </span>
      <input
        name={name}
        type={o.type ?? 'text'}
        inputMode={o.type === 'tel' ? 'tel' : undefined}
        autoComplete={o.auto}
        required={o.majburiy !== false}
        maxLength={o.max ?? 50}
        placeholder={o.ph}
        aria-invalid={err(name) ? true : undefined}
      />
      {err(name) && <small className="az-err">{err(name)}</small>}
    </label>
  )

  if (state?.ok)
    return (
      <div className="az-result" role="status">
        <span className="az-result-ic" aria-hidden="true">
          ✓
        </span>
        <h2>Arizangiz qabul qilindi</h2>
        {state.token && <p>Guvohnomangiz ochilmoqda…</p>}
      </div>
    )

  return (
    <form
      ref={form}
      className="az-form is-uzun"
      noValidate
      // maydon tuzatila boshlashi bilan uning xato yozuvi olib tashlanadi
      onChange={(e) => {
        const el = e.target as unknown as HTMLInputElement
        const f = (el.closest<HTMLElement>('[data-maydon]')?.dataset.maydon ?? el.name) as MemberField
        if (state?.errors?.[f]) setState({ ...state, errors: { ...state.errors, [f]: undefined } })
      }}
      onSubmit={(e) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        start(async () => {
          const r = await safeCall(() => submitMembership(fd), { ok: false, message: NET_ERR })
          setState(r)
          if (!r.ok) setYuborildi((n) => n + 1)
          // to‘liq yuklash bilan o‘tiladi: shaxsiy havola statistika hisoblagichiga tushmaydi (CfBeacon)
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- ataylab to‘liq yuklash
          if (r.ok && r.token) window.location.assign(`${guvohnomaHref}/${r.token}`)
        })
      }}
    >
      <p className="az-form-title">A’zolikka ariza</p>
      {matn('lastName', 'Familiyasi', { auto: 'family-name' })}
      <div className="az-row">
        {matn('firstName', 'Ismi', { auto: 'given-name' })}
        {matn('patronymic', 'Otasining ismi', { auto: 'additional-name', majburiy: false, ph: 'Abdulaziz o‘g‘li' })}
      </div>
      <SanaField err={err('birthDate')} />
      <label className="az-field">
        <span>
          Fuqaroligi <i aria-hidden="true">*</i>
        </span>
        <select name="citizenship" defaultValue="uz" aria-invalid={err('citizenship') ? true : undefined}>
          {FUQAROLIK.map((f) => (
            <option key={f.v} value={f.v}>
              {f.t}
            </option>
          ))}
        </select>
        {err('citizenship') && <small className="az-err">{err('citizenship')}</small>}
      </label>
      <PlaceField ottlar={ottlar} err={err('place')} />
      <div className="az-row">
        {matn('phone', 'Telefon', { type: 'tel', auto: 'tel', max: 32, ph: '+998 90 123 45 67' })}
        {matn('email', 'Elektron pochta', { type: 'email', auto: 'email', max: 160, ph: 'nom@pochta.uz' })}
      </div>
      <TelegramTasdiq majburiy err={err('telegram')} izoh="Telegram hisobingiz va telefon raqamingiz tasdiqlanadi. Guvohnomangiz ham Telegramga keladi." />
      <SuratField err={err('photo')} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="az-hp" aria-hidden="true" />
      <label className="az-check">
        <input type="checkbox" name="agree" required aria-invalid={err('agree') ? true : undefined} />
        <span>
          <a href={ustavHref} target="_blank" rel="noopener noreferrer">
            Ittifoq Ustavi
          </a>{' '}
          bilan tanishdim, uning maqsadlarini qo‘llab-quvvatlayman va a’zolik majburiyatlarini bajarishni zimmamga olaman.
        </span>
      </label>
      {err('agree') && <small className="az-err">{err('agree')}</small>}
      <label className="az-check">
        <input type="checkbox" name="consent" required aria-invalid={err('consent') ? true : undefined} />
        <span>Shaxsiy ma’lumotlarimning a’zolikni rasmiylashtirish va guvohnoma berish maqsadida qayta ishlanishiga roziman.</span>
      </label>
      {err('consent') && <small className="az-err">{err('consent')}</small>}
      {state && !state.ok && (!state.errors || Object.values(state.errors).some(Boolean)) && (
        <p className="az-msg" role="alert">
          {state.message}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? 'Yuborilmoqda…' : 'Arizani yuborish'}
        <span className="ic">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </span>
      </button>
    </form>
  )
}
