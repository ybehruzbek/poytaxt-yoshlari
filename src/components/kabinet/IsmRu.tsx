'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { ismRuSaqla } from '@/app/(frontend)/actions/ism-ru'
import type { IsmRu as Ism } from '@/lib/guvohnoma/ism-ru'
import { NET_ERR, safeCall } from '@/lib/net'

/** Guvohnomaning o‘zbekcha-ruscha ko‘rinishi uchun ism: tizim yozib beradi, odam tekshirib tasdiqlaydi */
export function IsmRu({ ism, bor }: { ism: Ism; bor: boolean }) {
  const router = useRouter()
  const [r, setR] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, start] = useTransition()
  return (
    <form
      className="kbn-k az-form kbn-shakl"
      method="post"
      onSubmit={(e) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        const q = (k: string) => String(fd.get(k) ?? '')
        start(async () => {
          const x = await safeCall(() => ismRuSaqla({ f: q('f'), i: q('i'), o: q('o') }), { ok: false, message: NET_ERR })
          setR(x)
          if (x.ok) router.refresh()
        })
      }}
    >
      <h3>Ismingizning kirillcha yozilishi</h3>
      <p>{bor ? 'Guvohnomaning o‘zbekcha-ruscha ko‘rinishida shu yozuv chiqadi.' : 'Hujjatingizdagi yozuv bilan solishtiring va tasdiqlang. Tasdiqlanmaguncha guvohnomada faqat lotincha ism turadi.'}</p>
      {([['f', 'Familiyasi', ism.f], ['i', 'Ismi', ism.i], ['o', 'Otasining ismi', ism.o]] as const).map(([n, t, v]) => (
        <label key={n} className="az-field">
          <span>{t}</span>
          <input name={n} lang="ru" defaultValue={v} maxLength={60} required={n !== 'o'} autoComplete="off" />
        </label>
      ))}
      {r && <p className={r.ok ? 'az-izoh' : 'az-err'} role="status">{r.message}</p>}
      <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? 'Saqlanmoqda…' : bor ? 'Saqlash' : 'Yozuv to‘g‘ri, tasdiqlayman'}</button>
    </form>
  )
}
