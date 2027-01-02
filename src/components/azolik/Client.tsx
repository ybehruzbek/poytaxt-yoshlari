'use client'

import { useEffect, useRef, useState, useTransition } from 'react'

import { type MemberField, type MemberState, submitMembership } from '@/app/(frontend)/actions/membership'
import { FUQAROLIK } from '@/lib/guvohnoma/daraja'
import { buYil, bugunSana, YOSHI_OSHGAN, sanaTogri, yoshXatosi } from '@/lib/guvohnoma/muddat'
import { type Jins, jinsTaxmin } from '@/lib/shaxs'
import { toJoriyAlifbo } from '@/lib/alifbo'
import { ismNamuna, ismShakli, OTA_IZOH, otaIsmi } from '@/lib/ism'
import { telefonKorinish } from '@/lib/telefon'
import { BLOK_QOIDA, BLOK_RAD } from '@/lib/tgchat/blok-matn'
import { NET_ERR, safeCall } from '@/lib/net'
import { useKorsat, useQoralama, useTayyor, useXatogaOt } from '@/lib/shakl'

import { Xatolar } from '@/components/site/Xatolar'
import { obunaYozuvi, TelegramTasdiq } from '../telegram/TelegramTasdiq'
import { type Hudud, JinsMaydoni, JoyMaydoni } from './Joy'
import { suratKorish } from './surat'
import { SuratNamuna } from './SuratNamuna'
import { TugJoyMaydoni } from './TugJoyMaydoni'

// yoshi to‘g‘ri kelmaydiganlar ham haqiqiy yilini tanlab, sababini ko‘radi
// saylanganlarda yosh chegarasi yo‘q
const tugilganYillar = () => Array.from({ length: 68 }, (_, i) => buYil() - 8 - i)
const OYLAR = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
const ikki = (n: number) => String(n).padStart(2, '0')

/** Sana: kun, oy, yil alohida tanlanadi — telefonda qulay va hamma brauzerda bir xil */
export function SanaField({ err, name = 'birthDate', label = 'Tug‘ilgan sanasi', yillar = tugilganYillar(), azoYoshi }: { err?: string; name?: string; label?: string; yillar?: number[]; azoYoshi?: (xato: string | null) => void }) {
  const [k, setK] = useState('')
  const [o, setO] = useState('')
  const [y, setY] = useState('')
  const inv = err ? true : undefined
  // sana to‘liq tanlanishi bilan a’zolik yoshi tekshiriladi
  const qoy = (kun: string, oy: string, yil: string) => {
    setK(kun)
    setO(oy)
    setY(yil)
    const s = `${yil}-${oy}-${kun}`
    azoYoshi?.(kun && oy && yil && sanaTogri(s) ? yoshXatosi(s, bugunSana()) : null)
  }
  return (
    <fieldset className="az-field az-sana" data-maydon={name}>
      <legend>
        {label} <i aria-hidden="true">*</i>
      </legend>
      <div>
        <select aria-label="Kun" value={k} onChange={(e) => qoy(e.target.value, o, y)} aria-invalid={inv} autoComplete={name === 'birthDate' ? 'bday-day' : undefined}>
          <option value="" disabled>
            Kun
          </option>
          {Array.from({ length: 31 }, (_, i) => (
            <option key={i} value={ikki(i + 1)}>
              {i + 1}
            </option>
          ))}
        </select>
        <select aria-label="Oy" value={o} onChange={(e) => qoy(k, e.target.value, y)} aria-invalid={inv} autoComplete={name === 'birthDate' ? 'bday-month' : undefined}>
          <option value="" disabled>
            Oy
          </option>
          {OYLAR.map((n, i) => (
            <option key={n} value={ikki(i + 1)}>
              {n}
            </option>
          ))}
        </select>
        <select aria-label="Yil" value={y} onChange={(e) => qoy(k, o, e.target.value)} aria-invalid={inv} autoComplete={name === 'birthDate' ? 'bday-year' : undefined}>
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
      {err && <small className={azoYoshi ? 'az-err az-ogoh' : 'az-err'} role={azoYoshi ? 'alert' : undefined}>{err}</small>}
    </fieldset>
  )
}

/** Guvohnoma suratli yoki suratsiz: arizachining o‘zi tanlaydi */
export function SuratField({ err: serverXato, majburiy, rasmiy }: { err?: string; majburiy?: boolean; /** yetakchi va koordinator: rasmiy kiyim majburiy */ rasmiy?: boolean }) {
  const [talab, setTalab] = useState<string | null>(null)
  const [suratli, setSuratli] = useState(true)
  const err = suratli ? (talab ?? serverXato) : undefined
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => () => void (url?.startsWith('blob:') && URL.revokeObjectURL(url)), [url])
  // qayta “Suratli” tanlansa, fayl maydoni bo‘sh ochiladi
  const almash = (v: boolean) => {
    setSuratli(v)
    setUrl(null)
    setTalab(null)
  }
  return (
    <fieldset className="az-field az-surat" data-maydon="photo">
      <legend>{majburiy ? <>Surat <i aria-hidden="true">*</i></> : 'Guvohnoma ko‘rinishi'}</legend>
      {!majburiy && <div className="az-tanlov">
        <label>
          <input type="radio" name="suratli" value="ha" checked={suratli} onChange={() => almash(true)} />
          <span>Suratli</span>
        </label>
        <label>
          <input type="radio" name="suratli" value="yoq" checked={!suratli} onChange={() => almash(false)} />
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
              <small>{url ? (err ? 'Bu surat guvohnomaga mos emas.' : 'Guvohnomaga surat shu ko‘rinishda tushadi.') : `JPG, PNG yoki WEBP, 8 MB gacha. ${rasmiy ? 'Rasmiy kiyimda bo‘lish majburiy.' : 'Rasmiy kiyim tavsiya etiladi.'} Kadr, chetdagi chiziq va xira oq fon o‘zi to‘g‘rilanadi.`}</small>
            </span>
            <input
              type="file"
              name="photo"
              accept="image/jpeg,image/png,image/webp"
              aria-invalid={err ? true : undefined}
              onChange={(e) => {
                const f = e.target.files?.[0]
                setUrl(f ? URL.createObjectURL(f) : null)
                setTalab(null)
                const maydon = e.target
                if (f)
                  void suratKorish(f).then((r) => {
                    if (!r || maydon.files?.[0] !== f) return
                    setTalab(r.xato)
                    setUrl(r.rasm)
                  })
              }}
            />
          </label>
          {/* tizim o‘zi aniqlay olmaydigan narsani odamning o‘zi suratga qarab tasdiqlaydi */}
          {url && !talab && (
            <label key={url} className="az-check">
              <input type="checkbox" name="suratTasdiq" />
              <span>{rasmiy ? 'Suratda rasmiy kiyimdaman, yuzim to‘g‘riga qaragan, boshim qiyshaymagan, orqada narsa ko‘rinmaydi' : 'Suratda yuzim to‘g‘riga qaragan, boshim qiyshaymagan, orqada narsa ko‘rinmaydi'}</span>
            </label>
          )}
        </>
      )}
      {err && (
        <small className="az-err az-ogoh" role="alert">
          {err}
          {!majburiy && ' Bunday surat bo‘lmasa, “Suratsiz” guvohnomani tanlang.'}
        </small>
      )}
    </fieldset>
  )
}

/** Ism guvohnomada qanday yozilishi: yuborishdan oldin xatosi ko‘rinadi */
export function IsmKorinishi({ fio: [f, i, o], jins }: { fio: string[]; jins: Jins | null }) {
  if (!f || !i || !o) return null
  const ota = otaIsmi(o.slice(0, 60), jins)
  return (
    <p className="az-korinish" role="status">
      Guvohnomada shunday yoziladi: <b>{[f, i].map((x) => ismShakli(toJoriyAlifbo(x.slice(0, 50).replace(/\s+/g, ' ')))).join(' ')} {ota.nom}</b>
      {ota.xato && <small className="az-err">{ota.xato}</small>}
    </p>
  )
}

/* ---------------- Onlayn ariza ---------------- */
export function OnlineForm({ ottlar, ustavHref, savolHref, guvohnomaHref }: { ottlar: Hudud[]; ustavHref: string; savolHref: string; guvohnomaHref: string }) {
  const [state, setState] = useState<MemberState | null>(null)
  const [pending, start] = useTransition()
  const [yoshXato, setYoshXato] = useState<string | null>(null)
  const [taxmin, setTaxmin] = useState<Jins | null>(null)
  const [jins, setJins] = useState<Jins | null>(null)
  const [fio, setFio] = useState(['', '', ''])
  const [raqamsiz, setRaqamsiz] = useState(true) // bot ulangan: raqam Telegramdan olinadi, shaklda so‘ralmaydi
  const form = useRef<HTMLFormElement>(null)
  const err = (f: MemberField) => state?.errors?.[f]

  const [yuborildi, setYuborildi] = useState(0)
  const [tgSon, setTgSon] = useState(0)
  const [blok, setBlok] = useState<string | null>(null) // bot bloklangani uchun ogohlantirish: rozilik belgisi bilan qayta yuboriladi
  const tayyor = useTayyor()
  const natija = useKorsat<HTMLDivElement>(state?.ok)
  useXatogaOt(form, yuborildi)
  const tozala = useQoralama(form, 'azolik', ['lastName', 'firstName', 'patronymic', 'email'])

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
        onBlur={o.type === 'tel' ? (e) => { e.target.value = telefonKorinish(e.target.value) } : undefined}
        aria-invalid={err(name) ? true : undefined}
      />
      {err(name) && <small className="az-err">{err(name)}</small>}
    </label>
  )

  const namuna = ismNamuna(jins ?? taxmin)

  if (state?.ok)
    return (
      <div className="az-result" role="status" ref={natija} tabIndex={-1}>
        <span className="az-result-ic" aria-hidden="true">
          ✓
        </span>
        <h2>Arizangiz qabul qilindi</h2>
        {state.message !== 'Arizangiz qabul qilindi.' && <p>{state.message}</p>}
        {state.token && <p>Guvohnomangiz ochilmoqda…</p>}
      </div>
    )

  return (
    <form
      ref={form}
      method="post"
      className="az-form is-uzun"
      noValidate
      // maydon tuzatila boshlashi bilan uning xato yozuvi olib tashlanadi
      onChange={(e) => {
        const el = e.target as unknown as HTMLInputElement
        if (['lastName', 'firstName', 'patronymic'].includes(el.name)) {
          const fd = new FormData(e.currentTarget)
          const l = ['lastName', 'firstName', 'patronymic'].map((k) => String(fd.get(k) ?? '').trim())
          setFio(l)
          setTaxmin(jinsTaxmin(l.join(' ')))
        }
        const f = (el.closest<HTMLElement>('[data-maydon]')?.dataset.maydon ?? el.name) as MemberField
        if (state?.errors?.[f]) setState({ ...state, errors: { ...state.errors, [f]: undefined } })
      }}
      onSubmit={(e) => {
        e.preventDefault()
        // 30 yoshdan oshgan yetakchi yoki koordinatorni server Telegram hisobi orqali taniydi, shu sababli uning arizasi to‘xtatilmaydi
        if (yoshXato && yoshXato !== YOSHI_OSHGAN) return setYuborildi((n) => n + 1) // yoshi to‘g‘ri kelmasa, ariza yuborilmaydi
        const fd = new FormData(e.currentTarget)
        start(async () => {
          const r = await safeCall(() => submitMembership(fd), { ok: false, message: NET_ERR }, fd)
          setState(r.errors?.blok && r.errors.blok !== BLOK_RAD ? { ...r, errors: { ...r.errors, blok: 'Ogohlantirish bilan tanishganingizni belgilang.' } } : r)
          if (r.errors?.blok) setBlok(r.errors.blok)
          if (r.ok) tozala()
          if (r.errors?.telegram && fd.get('tgToken') && !obunaYozuvi(r.errors.telegram)) setTgSon((n) => n + 1) // tasdiq eskirgan yoki ishlatilgan
          if (!r.ok) setYuborildi((n) => n + 1)
          // to‘liq yuklash bilan o‘tiladi: shaxsiy havola statistika hisoblagichiga tushmaydi (CfBeacon)
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- ataylab to‘liq yuklash
          if (r.ok && r.token) window.location.assign(`${guvohnomaHref}/${r.token}`)
        })
      }}
    >
      <p className="az-form-title">A’zolikka ariza</p>
      <TelegramTasdiq shakl="azo" key={tgSon} majburiy yordam={savolHref} obuna="ariza" err={err('telegram')} onHolat={setRaqamsiz} onTasdiq={() => setState((s) => (s?.errors?.telegram ? { ...s, errors: { ...s.errors, telegram: undefined } } : s))} izoh="O‘z Telegram hisobingiz orqali tasdiqlang: telefon raqamingiz undan olinadi, guvohnomangiz ham shu yerga keladi. Bitta hisob bilan bir kishiga guvohnoma beriladi." />
      {matn('lastName', 'Familiyasi', { auto: 'family-name', ph: namuna.lastName })}
      <div className="az-row">
        {matn('firstName', 'Ismi', { auto: 'given-name', ph: namuna.firstName })}
        {matn('patronymic', 'Otasining ismi', { auto: 'additional-name', ph: namuna.patronymic })}
      </div>
      <p className="az-izoh">{OTA_IZOH}</p>
      <SanaField err={yoshXato ?? err('birthDate')} azoYoshi={setYoshXato} />
      <TugJoyMaydoni err={err('birthRegion')} />
      <JinsMaydoni taxmin={taxmin} err={taxmin ? undefined : err('gender')} tozala={() => state?.errors?.gender && setState({ ...state, errors: { ...state.errors, gender: undefined } })} onTanla={setJins} />
      <IsmKorinishi fio={fio} jins={jins ?? taxmin} />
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
        <small className="az-izoh">Boshqa davlat fuqarosi bo‘lsangiz, shaklni to‘ldirmasdan Telegram botimizga yozing.</small>
        {err('citizenship') && <small className="az-err">{err('citizenship')}</small>}
      </label>
      <JoyMaydoni ottlar={ottlar} err={err('place')} tozala={() => state?.errors?.place && setState({ ...state, errors: { ...state.errors, place: undefined } })} />
      {!raqamsiz && matn('phone', 'Telefon', { type: 'tel', auto: 'tel', max: 32, ph: '+998 90 123 45 67' })}
      {matn('email', 'Elektron pochta', { type: 'email', auto: 'email', max: 160, ph: 'nom@pochta.uz' })}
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
      {blok && (
        <>
          <p className="az-err az-ogoh" role="alert">{blok}</p>
          {blok !== BLOK_RAD && (
            <label className="az-check">
              <input type="checkbox" name="blokOk" required aria-invalid={err('blok') ? true : undefined} />
              <span>Ogohlantirish bilan tanishdim, botni bloklamayman.</span>
            </label>
          )}
        </>
      )}
      {!blok && <p className="az-izoh">{BLOK_QOIDA}</p>}
      <Xatolar state={state} />
      <button type="submit" className="btn btn-primary" disabled={pending || !tayyor}>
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
