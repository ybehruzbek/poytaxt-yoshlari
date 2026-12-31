'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'

import { type AppealField, type AppealState, submitAppeal } from '@/app/(frontend)/actions/appeal'
import { Xatolar } from '@/components/site/Xatolar'
import { obunaYozuvi, TelegramTasdiq } from '@/components/telegram/TelegramTasdiq'
import { azolikIstagi } from '@/lib/mavzu'
import { telefonKorinish } from '@/lib/telefon'
import { NET_ERR, safeCall } from '@/lib/net'
import { useKorsat, useQoralama, useTayyor, useXatogaOt } from '@/lib/shakl'

const MAX = 10 * 1024 * 1024
const ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx'

/** "Ariza, taklif yoki şikoyat" şakli — bazaga (admin paneldagi "Murojaatlar") yozadi */
export function AppealForm() {
  const { locale } = useParams<{ locale?: string }>()
  const formRef = useRef<HTMLFormElement>(null)
  const [state, setState] = useState<AppealState | null>(null)
  const [azolik, setAzolik] = useState(false) // matn “a’zo bo‘lmoqchiman” mazmunida: unga murojaat emas, ariza kerak
  const [fileName, setFileName] = useState('')
  const [son, setSon] = useState(0) // yuborilgach, Telegram bloki boshidan ochiladi
  const [raqamsiz, setRaqamsiz] = useState(true) // bot ulangan: raqam Telegramdan olinadi
  const [pending, start] = useTransition()
  const [xatolik, setXatolik] = useState(0)
  const tayyor = useTayyor()
  const natija = useKorsat<HTMLParagraphElement>(state?.ok && state)
  useXatogaOt(formRef, xatolik)
  const tozala = useQoralama(formRef, 'murojaat', ['name', 'email', 'message'])
  // botda mavzu tanlangan bo‘lsa (?tur=taklif), turi oldindan belgilanadi
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tur')
    const r = t && formRef.current?.querySelectorAll<HTMLInputElement>('input[name="type"]')
    if (r) for (const x of r) if (x.value === t) x.checked = true
  }, [])
  const err = (f: AppealField) => state?.errors?.[f]

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const fd = new FormData(form)
    // murojaat turi tanlanmaguniça yuborilmaydi
    if (!fd.get('type')) {
      setState({ ok: false, errors: { type: 'Murojaat turini tanlang: ariza, taklif yoki shikoyat.' }, message: 'Iltimos, belgilangan maydonlarni tekshiring.' })
      form.querySelector<HTMLInputElement>('input[name="type"]')?.focus()
      return
    }
    const f = fd.get('file')
    if (f instanceof File && f.size > MAX) {
      setState({ ok: false, errors: { file: 'Fayl hajmi 10 MB dan oshmasin.' }, message: 'Iltimos, belgilangan maydonlarni tekshiring.' })
      return
    }
    start(async () => {
      const res = await safeCall(() => submitAppeal(fd), { ok: false, message: NET_ERR }, fd)
      setState(res)
      if (res.ok) {
        form.reset()
        tozala()
        setFileName('')
        setAzolik(false)
        setSon((n) => n + 1)
      } else if (res.errors?.telegram && fd.get('tgToken') && !obunaYozuvi(res.errors.telegram)) setSon((n) => n + 1) // tasdiq eskirgan yoki ishlatilgan
      if (!res.ok) setXatolik((n) => n + 1)
    })
  }

  // tur tanlanişi bilan uning ogohlantirişi yöqoladi
  const clearType = () => {
    if (!state?.errors?.type) return
    const { type: _t, ...rest } = state.errors
    setState({ ...state, errors: rest })
  }

  /** Tuzatilgan maydon xatosi darhol olib tashlanadi */
  const tuzatildi = (k: AppealField) => setState((s) => (s?.errors?.[k] ? { ...s, errors: { ...s.errors, [k]: undefined } } : s))

  const field = (id: AppealField) => ({
    'aria-invalid': err(id) ? true : undefined,
    'aria-describedby': err(id) ? `af-${id}-err` : undefined,
  })
  const errEl = (id: AppealField) =>
    err(id) ? (
      <small className="cb-err" id={`af-${id}-err`}>
        {err(id)}
      </small>
    ) : null

  return (
    <form ref={formRef} className="cb-form" method="post" onSubmit={onSubmit} onChange={(e) => tuzatildi((e.target as unknown as HTMLInputElement).name as AppealField)} noValidate>
      <p className="cb-form-title">Murojaat yuborish</p>
      <TelegramTasdiq shakl="murojaat" key={son} majburiy obuna="murojaat" onHolat={setRaqamsiz} onTasdiq={() => tuzatildi('telegram')} err={err('telegram')} izoh="Telefon raqamingiz tasdiqlangan hisobingizdan olinadi. Murojaatga javob ham Telegramga keladi." />

      <fieldset
        className="cb-types"
        aria-invalid={err('type') ? true : undefined}
        aria-describedby={err('type') ? 'af-type-err' : undefined}
      >
        <legend>
          Murojaat turi <i aria-hidden="true">*</i>
        </legend>
        {[
          ['ariza', 'Ariza'],
          ['taklif', 'Taklif'],
          ['shikoyat', 'Shikoyat'],
        ].map(([v, l]) => (
          <label key={v}>
            <input type="radio" name="type" value={v} required onChange={clearType} />
            <span>{l}</span>
          </label>
        ))}
        {errEl('type')}
      </fieldset>

      <label className="cb-field">
        <span>Familiya, ism, otasining ismi <i aria-hidden="true">*</i></span>
        <input name="name" autoComplete="name" required maxLength={120} placeholder="Masalan: Aliyev Vali Anvar o‘g‘li" {...field('name')} />
        {errEl('name')}
      </label>
      <div className={raqamsiz ? undefined : 'cb-row'}>
        {!raqamsiz && (
        <label className="cb-field">
          <span>Telefon <i aria-hidden="true">*</i></span>
          <input name="phone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="+998 90 123 45 67" onBlur={(e) => { e.target.value = telefonKorinish(e.target.value) }} {...field('phone')} />
          {errEl('phone')}
        </label>
        )}
        <label className="cb-field">
          <span>Elektron pochta <i aria-hidden="true">*</i></span>
          <input name="email" type="email" autoComplete="email" required placeholder="nom@pochta.uz" {...field('email')} />
          {errEl('email')}
        </label>
      </div>
      <label className="cb-field">
        <span>Xabar <i aria-hidden="true">*</i></span>
        <textarea name="message" rows={3} required maxLength={4000} placeholder="Murojaat mazmunini bayon qiling" onBlur={(e) => setAzolik(azolikIstagi(e.target.value))} {...field('message')} />
        {errEl('message')}
      </label>
      {azolik && (
        <p className="cb-azolik" role="status">
          <span>Yoshlar ittifoqiga a’zo bo‘lish uchun murojaat yuborish shart emas. A’zolik arizasini to‘ldiring: guvohnoma Telegram orqali beriladi.</span>
          <Link className="btn btn-primary" href={`/${locale ?? 'uz'}/boglanish/azo-bolish`}>
            A’zolik arizasi
          </Link>
        </p>
      )}


      <label className={`cb-file${fileName ? ' has' : ''}`}>
        <input
          type="file"
          name="file"
          accept={ACCEPT}
          onChange={(e) => setFileName(e.currentTarget.files?.[0]?.name ?? '')}
          {...field('file')}
        />
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5" />
        </svg>
        <span>
          <b>{fileName || 'Fayl biriktirish'}</b>
          <small>{fileName ? 'Boshqa fayl tanlash uchun bosing' : 'PDF, JPG, PNG, Word · 10 MB gacha (ixtiyoriy)'}</small>
        </span>
      </label>
      {errEl('file')}

      {/* botlar uchun yashirin maydon — odamlar ko'rmaydi */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="cb-hp" aria-hidden="true" />

      <button type="submit" className="btn btn-primary" disabled={pending || !tayyor} aria-busy={pending}>
        {pending ? 'Yuborilmoqda…' : 'Yuborish'}
        <span className="ic">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </span>
      </button>
      <p className="cb-note"><i aria-hidden="true">*</i> — to‘ldirilishi majburiy maydonlar</p>

      {state?.ok && state.message && (
        <p ref={natija} tabIndex={-1} className="cb-msg ok" role="status">
          {state.message}
        </p>
      )}
      <Xatolar state={state} sinf="cb-msg bad" />
    </form>
  )
}
