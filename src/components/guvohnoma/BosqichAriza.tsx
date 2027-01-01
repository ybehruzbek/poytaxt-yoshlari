'use client'

import { useState, useTransition } from 'react'

import { bosqichAriza } from '@/app/(frontend)/actions/bosqich'
import { TelegramTasdiq } from '@/components/telegram/TelegramTasdiq'
import { FAOL_SHARTI } from '@/lib/guvohnoma/daraja'
import { NET_ERR, safeCall } from '@/lib/net'

/** Keyingi a’zolik bosqichiga ariza: bosqich, qilingan ish va dalil fayllari */
export function BosqichAriza({ token, tasdiqKerak, berilgan, bosqichlar }: { token: string; /** egasi shaxsiy kabinetga hozirgina kirmagan: Telegram hisobi so‘raladi */ tasdiqKerak: boolean; /** guvohnoma berilgan kun: 31.12.2026 */ berilgan: string; bosqichlar: { v: string; t: string; d: string }[] }) {
  const [level, setLevel] = useState(bosqichlar[0].v)
  const [fayllar, setFayllar] = useState<string[]>([])
  const [tasdiq, setTasdiq] = useState(tasdiqKerak)
  const [xato, setXato] = useState('')
  const [pending, start] = useTransition()
  return (
    <form
      method="post"
      className="az-form is-uzun"
      noValidate
      onChange={() => setXato('')}
      onSubmit={(e) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        if (level === 'faol' && fd.get('shart') !== 'ha') return setXato(FAOL_SHARTI)
        if (fd.getAll('files').length > 3) return setXato('Ko‘pi bilan 3 ta fayl biriktiring.')
        start(async () => {
          const r = await safeCall(() => bosqichAriza(token, fd), { ok: false, message: NET_ERR }, fd)
          if (r.ok) return window.location.reload()
          if ('tasdiq' in r) setTasdiq(true) // kabinetga kirganiga 10 daqiqadan oshgan
          setXato(r.message)
        })
      }}
    >
      <p className="az-form-title">Keyingi bosqichga ariza</p>
      <fieldset className="az-field">
        <legend>
          Bosqich <i aria-hidden="true">*</i>
        </legend>
        <div className="az-tanlov is-uch">
          {bosqichlar.map((b) => (
            <label key={b.v}>
              <input type="radio" name="level" value={b.v} checked={level === b.v} onChange={() => setLevel(b.v)} />
              <span>{b.t}</span>
            </label>
          ))}
        </div>
        <small>{bosqichlar.find((b) => b.v === level)?.d}</small>
      </fieldset>
      {level === 'faol' && (
        <div className="gv-xabar is-ogoh">
          <b>Avvalgi tadbirlar hisobga olinmaydi</b>
          <p>Guvohnomangiz {berilgan} kuni berilgan. Faqat shu kundan keyin qatnashgan tadbirlaringiz hisoblanadi, kamida 5 ta bo‘lishi kerak.</p>
          <label className="az-check">
            <input type="checkbox" name="shart" value="ha" />
            <span>A’zo bo‘lganimdan keyin kamida 5 ta tadbirda qatnashganman</span>
          </label>
        </div>
      )}
      <label className="az-field">
        <span>
          Qilgan ishlaringiz <i aria-hidden="true">*</i>
        </span>
        <textarea name="text" rows={6} required maxLength={3000} placeholder="Qaysi tadbirlarda qatnashganingiz, qanday g‘oya yoki loyihani amalga oshirganingiz, sanasi va natijasi." />
        <small>Faollik a’zolik guvohnomasi berilgan kundan hisoblanadi: shu kundan keyingi ishlaringizni yozing.</small>
      </label>
      <label className="az-yukla is-fayl">
        <span>
          <b>Dalil fayllarini biriktirish</b>
          <small>{fayllar.length ? fayllar.join(', ') : 'Sertifikat, surat yoki hujjat: 3 tagacha, jami 10 MB gacha (PDF, JPG, PNG, WEBP, Word).'}</small>
        </span>
        <input type="file" name="files" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx" onChange={(e) => setFayllar([...(e.target.files ?? [])].map((f) => f.name))} />
      </label>
      {tasdiq && <TelegramTasdiq majburiy obuna="ariza" izoh="Arizani faqat guvohnoma egasi berishi uchun Telegram hisobingiz tasdiqlanadi." />}
      {xato && (
        <small className="az-err az-ogoh" role="alert">
          {xato}
        </small>
      )}
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? 'Yuborilmoqda…' : 'Arizani yuborish'}
      </button>
    </form>
  )
}
