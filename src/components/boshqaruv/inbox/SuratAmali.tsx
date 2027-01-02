'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { suratRad, suratRuxsat } from '@/lib/boshqaruv/surat-actions'
import { suratSabablari } from '@/lib/guvohnoma/surat-sabab'

import { xato } from '../amal'

/** Guvohnomadagi surat ustida amal: sabab bosiladi, surat olinadi va egasiga xabar boradi. A’zo, volontyor va koordinatorda bitta ko‘rinish */
export function SuratAmali({ tur, id, suratId, yopiq, say }: { tur: 'azo' | 'volontyor' | 'rahbar'; id: number; /** ko‘rinib turgan surat; yo‘q bo‘lsa, tugma chiqmaydi */ suratId: number | null; yopiq: boolean; say: (t: string, bad?: boolean) => void }) {
  const router = useRouter()
  const [och, setOch] = useState(false)
  const [pending, start] = useTransition()
  const bajar = (f: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const r = await f().catch(xato)
      say(r.message, !r.ok)
      setOch(false)
      router.refresh()
    })
  return (
    <>
      {suratId &&
        (och ? (
          <div className="sr-sabab" role="group" aria-label="Surat nega mos emas">
            <p>Nega mos emas? Sababni bossangiz, surat olib tashlanadi va egasiga xabar boradi.</p>
            {suratSabablari(tur === 'rahbar').map((s) => (
              <button key={s.v} type="button" className="btn btn-sm btn-ghost" disabled={pending} onClick={() => bajar(() => suratRad(suratId, s.v))}>{s.t}</button>
            ))}
            <button type="button" className="ix__del" disabled={pending} onClick={() => setOch(false)}>{pending ? 'Bajarilmoqda…' : 'Ortga'}</button>
          </div>
        ) : (
          <p><button type="button" className="ix__del" onClick={() => setOch(true)}>Surat talabga mos emas</button></p>
        ))}
      {yopiq && (
        <p>
          Surat yuklash cheklangan: talabga mos bo‘lmagan surat takroran qo‘yilgan.{' '}
          <button type="button" className="ix__del" disabled={pending} onClick={() => bajar(() => suratRuxsat(tur, id))}>Cheklovni olish</button>
        </p>
      )}
    </>
  )
}
