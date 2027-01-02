'use client'

import { useState, useTransition } from 'react'

import { bosqichAriza } from '@/app/(frontend)/actions/bosqich'
import { TelegramTasdiq } from '@/components/telegram/TelegramTasdiq'
import { NET_ERR, safeCall } from '@/lib/net'

/** Kengash ochgan bosqichga ariza: qilingan ish va dalil fayllari. Bosqichni server ruxsatdan oladi */
export function BosqichAriza({ token, tasdiqKerak, nomi, shart, gacha }: { token: string; /** egasi shaxsiy kabinetga hozirgina kirmagan: Telegram hisobi so‘raladi */ tasdiqKerak: boolean; nomi: string; shart: string; /** ariza yopiladigan kun: 01.02.2027 */ gacha: string }) {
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
        if (fd.getAll('files').length > 3) return setXato('Ko‘pi bilan 3 ta fayl biriktiring.')
        start(async () => {
          const r = await safeCall(() => bosqichAriza(token, fd), { ok: false, message: NET_ERR }, fd)
          if (r.ok) return window.location.reload()
          if ('tasdiq' in r) setTasdiq(true) // kabinetga kirganiga 10 daqiqadan oshgan
          setXato(r.message)
        })
      }}
    >
      <p className="az-form-title">“{nomi}” bosqichiga ariza</p>
      <p>Kengash Sizga arizani ochdi, uni {gacha} gacha topshiring. {shart}</p>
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
