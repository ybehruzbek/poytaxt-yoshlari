'use client'

import { type ReactNode, useId, useMemo, useRef, useState, useTransition } from 'react'

import { buYil } from '@/lib/guvohnoma/muddat'
import { type OfficerField, type OfficerState, submitOfficer } from '@/app/(frontend)/actions/officer'
import { KURSLAR } from '@/lib/guvohnoma/kengash-nomi'
import { type Lavozim, lavozim } from '@/lib/guvohnoma/lavozim'
import { FUQAROLIK } from '@/lib/guvohnoma/daraja'
import { telefonKorinish } from '@/lib/telefon'
import { NET_ERR, safeCall } from '@/lib/net'
import { useKorsat, useQoralama, useTayyor, useXatogaOt } from '@/lib/shakl'
import { ismNamuna, OTA_IZOH } from '@/lib/ism'
import { type Jins, jinsTaxmin } from '@/lib/shaxs'

import { Xatolar } from '@/components/site/Xatolar'
import { obunaYozuvi, TelegramTasdiq } from '../telegram/TelegramTasdiq'
import { IsmKorinishi, SanaField, SuratField } from './Client'
import { JinsMaydoni } from './Joy'
import { FakultetTanla } from './FakultetTanla'
import { FaoliyatTuri } from './FaoliyatTuri'
import { Qidiruv } from './Qidiruv'
import { TugJoyMaydoni } from './TugJoyMaydoni'

/** Yetakchi avvalgi muddatlarda ham saylangan bo‘lishi mumkin */
const saylanganYillar = (yetakchi: boolean) => Array.from({ length: yetakchi ? 15 : 4 }, (_, i) => buYil() - i)

/** Yoshlar yetakchisi va koordinator guvohnomasiga ariza */
export function RahbarForm({ ottlar, ustavHref, guvohnomaHref }: { ottlar: string[]; ustavHref: string; guvohnomaHref: string }) {
  const [post, setPost] = useState<Lavozim | ''>('')
  const [joy, setJoy] = useState('')
  const [state, setState] = useState<OfficerState | null>(null)
  const [pending, start] = useTransition()
  const [xatolik, setXatolik] = useState(0)
  const [taxmin, setTaxmin] = useState<Jins | null>(null)
  const [jins, setJins] = useState<Jins | null>(null)
  const [fio, setFio] = useState(['', '', ''])
  const form = useRef<HTMLFormElement>(null)
  const err = (f: OfficerField) => state?.errors?.[f]
  const L = lavozim(post)
  const koordinator = !!post && post !== 'yetakchi'
  const joyId = useId()
  const joylar = useMemo(() => ottlar.map((v) => ({ v })), [ottlar])

  const [tgSon, setTgSon] = useState(0)
  const tayyor = useTayyor()
  const natija = useKorsat<HTMLDivElement>(state?.ok)
  useXatogaOt(form, xatolik)
  const qoralamaTozala = useQoralama(form, 'rahbar', ['lastName', 'firstName', 'patronymic', 'phone', 'email'])

  const quti = (name: OfficerField, label: string, ich: ReactNode, majburiy = true, izoh?: string) => (
    <label className="az-field">
      <span>
        {label} {majburiy && <i aria-hidden="true">*</i>}
      </span>
      {ich}
      {izoh && <small className="az-izoh">{izoh}</small>}
      {err(name) && <small className="az-err">{err(name)}</small>}
    </label>
  )
  const matn = (name: OfficerField, label: string, o: { majburiy?: boolean; auto?: string; type?: string; max?: number; ph?: string; izoh?: string } = {}) =>
    quti(name, label, <input name={name} type={o.type ?? 'text'} autoComplete={o.auto} maxLength={o.max ?? 50} placeholder={o.ph} onBlur={o.type === 'tel' ? (e) => { e.target.value = telefonKorinish(e.target.value) } : undefined} aria-invalid={err(name) ? true : undefined} />, o.majburiy !== false, o.izoh)
  const tozala = (f: OfficerField) => setState((x) => (x?.errors?.[f] ? { ...x, errors: { ...x.errors, [f]: undefined } } : x))

  const namuna = ismNamuna(jins ?? taxmin)

  if (state?.ok)
    return (
      <div className="az-result" role="status" ref={natija} tabIndex={-1}>
        <span className="az-result-ic" aria-hidden="true">
          ✓
        </span>
        <h2>Arizangiz qabul qilindi</h2>
        {state.token && <p>Ariza sahifangiz ochilmoqda…</p>}
      </div>
    )

  return (
    <form
      ref={form}
      method="post"
      className="az-form is-uzun"
      noValidate
      onChange={(e) => {
        const el = e.target as unknown as HTMLInputElement
        if (['lastName', 'firstName', 'patronymic'].includes(el.name)) {
          const fd = new FormData(e.currentTarget)
          const l = ['lastName', 'firstName', 'patronymic'].map((k) => String(fd.get(k) ?? '').trim())
          setFio(l)
          setTaxmin(jinsTaxmin(l.join(' ')))
        }
        const f = (el.closest<HTMLElement>('[data-maydon]')?.dataset.maydon ?? el.name) as OfficerField
        if (state?.errors?.[f]) setState({ ...state, errors: { ...state.errors, [f]: undefined } })
      }}
      onSubmit={(e) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        start(async () => {
          const r = await safeCall(() => submitOfficer(fd), { ok: false, message: NET_ERR }, fd)
          setState(r)
          if (r.ok) qoralamaTozala()
          if (r.errors?.telegram && fd.get('tgToken') && !obunaYozuvi(r.errors.telegram)) setTgSon((n) => n + 1) // tasdiq eskirgan yoki ishlatilgan
          if (!r.ok) setXatolik((n) => n + 1)
          // to‘liq yuklash bilan o‘tiladi: shaxsiy havola statistika hisoblagichiga tushmaydi (CfBeacon)
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- ataylab to‘liq yuklash
          if (r.ok && r.token) window.location.assign(`${guvohnomaHref}/${r.token}`)
        })
      }}
    >
      <p className="az-form-title">Guvohnoma uchun ariza</p>
      <TelegramTasdiq shakl="rahbar" key={tgSon} majburiy obuna="ariza" err={err('telegram')} izoh="Telegram hisobingiz va telefon raqamingiz tasdiqlanadi. Ariza natijasi va guvohnomangiz ham Telegramga keladi." />
      <FaoliyatTuri post={post} setPost={setPost} err={err} tozala={tozala} />
      {matn('lastName', 'Familiyasi', { auto: 'family-name', ph: namuna.lastName })}
      <div className="az-row">
        {matn('firstName', 'Ismi', { auto: 'given-name', ph: namuna.firstName })}
        {matn('patronymic', 'Otasining ismi', { auto: 'additional-name', ph: namuna.patronymic })}
      </div>
      <p className="az-izoh">{OTA_IZOH}</p>
      <SanaField err={err('birthDate')} />
      <TugJoyMaydoni err={err('birthRegion')} />
      <JinsMaydoni taxmin={taxmin} err={taxmin ? undefined : err('gender')} tozala={() => state?.errors?.gender && setState({ ...state, errors: { ...state.errors, gender: undefined } })} onTanla={setJins} />
      <IsmKorinishi fio={fio} jins={jins ?? taxmin} />
      {quti(
        'citizenship',
        'Fuqaroligi',
        <select name="citizenship" defaultValue="uz" aria-invalid={err('citizenship') ? true : undefined}>
          {FUQAROLIK.map((f) => (
            <option key={f.v} value={f.v}>
              {f.t}
            </option>
          ))}
        </select>,
      )}
      <div className="az-field" data-maydon="place">
        <label htmlFor={joyId}>
          <span>
            Oliy ta’lim tashkiloti <i aria-hidden="true">*</i>
          </span>
        </label>
        <Qidiruv
          id={joyId}
          name="place"
          variantlar={joylar}
          xato={!!err('place')}
          onTanla={(v) => (setJoy(v), state?.errors?.place && setState({ ...state, errors: { ...state.errors, place: undefined } }))}
        />
        {err('place') && <small className="az-err">{err('place')}</small>}
      </div>
      {(post === 'fakultet' || post === 'fakyonalish') && <FakultetTanla key={joy} joy={joy} xato={err('faculty')} />}
      {koordinator && (
        <div className="az-row">
          {matn('major', 'Ta’lim yo‘nalishi', { max: 100, ph: 'Menejment', izoh: 'Nomini qisqartirmasdan, “yo‘nalishi” so‘zisiz to‘liq va to‘g‘ri yozing.' })}
          {quti(
            'course',
            'Kursi',
            <select name="course" defaultValue="" aria-invalid={err('course') ? true : undefined}>
              <option value="" disabled>
                Tanlang
              </option>
              {KURSLAR.map((g) => (
                <optgroup key={g.t} label={g.t}>
                  {g.l.map((k) => (
                    <option key={k} value={k}>
                      {k.replace(' talabasi', '')}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>,
          )}
        </div>
      )}
      <SanaField name="appointedAt" label={post ? L.sana : 'Saylangan sana'} yillar={saylanganYillar(post === 'yetakchi')} err={err('appointedAt')} />
      {post === 'yetakchi' && <p className="az-izoh">Avvalgi muddatlarda ham yetakchi bo‘lgan bo‘lsangiz, birinchi marta saylangan sanangizni ko‘rsating.</p>}
      <div className="az-row">
        {matn('phone', 'Telefon', { type: 'tel', auto: 'tel', max: 32, ph: '+998 90 123 45 67' })}
        {matn('email', 'Elektron pochta', { type: 'email', auto: 'email', max: 160, ph: 'nom@pochta.uz' })}
      </div>
      <SuratField majburiy rasmiy err={err('photo')} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="az-hp" aria-hidden="true" />
      <label className="az-check">
        <input type="checkbox" name="agree" aria-invalid={err('agree') ? true : undefined} />
        <span>
          <a href={ustavHref} target="_blank" rel="noopener noreferrer">
            Ittifoq Ustavi
          </a>{' '}
          bilan tanishdim va Ittifoqqa a’zo bo‘lishga roziman. A’zolik guvohnomasi ham shu ariza bilan beriladi.
        </span>
      </label>
      {err('agree') && <small className="az-err">{err('agree')}</small>}
      <label className="az-check">
        <input key={String(koordinator)} type="checkbox" name="consent" aria-invalid={err('consent') ? true : undefined} />
        <span>Shaxsiy ma’lumotlarimning faoliyat turimni tasdiqlash va guvohnoma berish maqsadida qayta ishlanishiga{koordinator && ', ismim, suratim, faoliyat turim, kursim va ta’lim yo‘nalishim saytdagi yoshlar kengashi sahifasida ko‘rsatilishiga'} roziman.</span>
      </label>
      {err('consent') && <small className="az-err">{err('consent')}</small>}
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
