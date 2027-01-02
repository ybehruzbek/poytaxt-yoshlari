'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { taklifRad } from '@/app/(frontend)/actions/tuzilma'
import { NET_ERR, safeCall } from '@/lib/net'

/** Avval yozilgan tuzilma: arizani davom ettirish yoki qisqa javob. “Ishlamaydi” degan javob ham inventarizatsiya uchun kerak */
export function TaklifJavobi({ id, href }: { id: number; href: string }) {
  const router = useRouter()
  const [sora, setSora] = useState<'ishlamaydi' | 'rahbar_emas' | ''>('')
  const [x, setX] = useState('')
  const [pending, start] = useTransition()
  const yubor = (j: 'ishlamaydi' | 'rahbar_emas') => start(async () => { const r = await safeCall(() => taklifRad(id, j), { ok: false, message: NET_ERR }); if (r.ok) router.refresh(); else setX(r.message) })
  return (
    <>
      {x && <p className="yk-xato" role="alert">{x}</p>}
      {sora ? (
        <div className="tz-tugma">
          <span>{sora === 'ishlamaydi' ? 'Tuzilma endi ishlamaydimi?' : 'Siz bu tuzilmaning rahbari emasmisiz?'}</span>
          <button type="button" className="yk-t is-kich" disabled={pending} onClick={() => yubor(sora)}>Ha, shunday</button>
          <button type="button" className="yk-t is-oq is-kich" onClick={() => setSora('')}>Orqaga</button>
        </div>
      ) : (
        <div className="tz-tugma">
          <Link className="yk-t" href={href}>Tekshirib, yuborish</Link>
          <button type="button" className="yk-t is-oq" onClick={() => setSora('ishlamaydi')}>Endi ishlamaydi</button>
          <button type="button" className="yk-t is-oq" onClick={() => setSora('rahbar_emas')}>Men rahbar emasman</button>
        </div>
      )}
    </>
  )
}
