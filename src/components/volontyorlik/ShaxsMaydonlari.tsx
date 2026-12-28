'use client'

import { useState } from 'react'

import { IsmKorinishi, SanaField } from '@/components/azolik/Client'
import { JinsMaydoni } from '@/components/azolik/Joy'
import { type Jins, jinsTaxmin } from '@/lib/shaxs'

type K = 'lastName' | 'firstName' | 'patronymic' | 'birthDate' | 'gender'
const YIL = new Date().getFullYear()
const YILLAR = Array.from({ length: 21 }, (_, i) => YIL - 15 - i)

/** Volontyor arizasi va guvohnomasi uchun umumiy qism: ism (guvohnomadagi ko‘rinishi bilan), tug‘ilgan sana, jinsi */
export function ShaxsMaydonlari({ err, tozala, jinsi = null }: { err?: (k: K) => string | undefined; tozala?: (k: K) => void; jinsi?: Jins | null }) {
  const [fio, setFio] = useState(['', '', ''])
  const [jins, setJins] = useState<Jins | null>(jinsi)
  const taxmin = jinsTaxmin(fio.join(' ')) ?? jinsi
  const matn = (i: number, name: K, label: string, auto: string, ph?: string) => (
    <label className="az-field">
      <span>
        {label} <i aria-hidden="true">*</i>
      </span>
      <input name={name} autoComplete={auto} required maxLength={50} placeholder={ph} value={fio[i]} aria-invalid={err?.(name) ? true : undefined} onChange={(e) => { const v = e.target.value; setFio((l) => l.map((x, k) => (k === i ? v : x))); tozala?.(name) }} />
      {err?.(name) && <small className="az-err">{err(name)}</small>}
    </label>
  )
  return (
    <>
      {matn(0, 'lastName', 'Familiyasi', 'family-name')}
      <div className="az-row">
        {matn(1, 'firstName', 'Ismi', 'given-name')}
        {matn(2, 'patronymic', 'Otasining ismi', 'additional-name', 'Abdulaziz')}
      </div>
      <p className="az-izoh">Faqat otangizning ismini yozing: “o‘g‘li” yoki “qizi” jinsingizga qarab o‘zi qo‘shiladi. Hujjatingizda “Karimovich” yoki “Karimovna” shaklida bo‘lsa, shunday yozing.</p>
      <SanaField err={err?.('birthDate')} yillar={YILLAR} />
      <JinsMaydoni taxmin={taxmin} err={taxmin ? undefined : err?.('gender')} tozala={() => tozala?.('gender')} onTanla={setJins} />
      <IsmKorinishi fio={fio.map((x) => x.trim())} jins={jins ?? taxmin} />
    </>
  )
}
