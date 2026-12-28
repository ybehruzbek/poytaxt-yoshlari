'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import type { InboxItem } from '@/lib/boshqaruv/inbox'
import { yutuqRad } from '@/lib/boshqaruv/yutuq-actions'
import { RAD_SABABI } from '@/lib/kabinet/yutuq-turi'

import { xato } from '../amal'

/** Yutuq: takroriy dalil haqida ogohlantirish, qaror tarixi va sabab bilan rad etish */
export function YutuqBlok({ id, status, y, say, radBoldi }: { id: number; status: string; y: NonNullable<InboxItem['yutuq']>; say: (t: string, bad?: boolean) => void; radBoldi: (xabar: string) => void }) {
  const router = useRouter()
  const [sabab, setSabab] = useState('')
  const [matn, setMatn] = useState('')
  const [pending, start] = useTransition()
  return (
    <>
      {y.takror.length > 0 && (
        <div className="ix__block ix__ogoh" role="alert">
          <h3>Bu dalilni boshqa odam ham yuborgan</h3>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {y.takror.map((t) => (
              <li key={t.id}>
                <Link href={`/boshqaruv/kiruvchi/yutuqlar?holat=all&id=${t.id}`}>{t.ism}</Link>: {t.nima}, {t.ozgarish}
              </li>
            ))}
          </ul>
        </div>
      )}
      {y.qaror && (
        <div className="ix__block">
          <h3>Qaror</h3>
          <p>
            {status === 'rad' ? 'Rad etilgan' : 'Tasdiqlangan'}: {y.qaror}
            {y.sabab && `. Sababi: ${y.sabab}`}
          </p>
        </div>
      )}
      {status === 'yangi' && (
        <div className="ix__block">
          <h3>
            Rad etish <small>sababi odamga yuboriladi</small>
          </h3>
          <select className="inp" aria-label="Rad etish sababi" value={sabab} onChange={(e) => setSabab(e.target.value)}>
            <option value="">Sababni tanlang</option>
            {RAD_SABABI.map((r) => (
              <option key={r.v} value={r.v}>
                {r.t}
              </option>
            ))}
            <option value="boshqa">Boshqa sabab</option>
          </select>
          {sabab === 'boshqa' && <input className="inp" style={{ marginTop: 10 }} aria-label="Sabab matni" maxLength={200} value={matn} onChange={(e) => setMatn(e.target.value)} />}
          {sabab && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ marginTop: 12 }}
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await yutuqRad(id, sabab, matn).catch(xato)
                  if (r.ok) radBoldi(r.message)
                  else {
                    say(r.message, true)
                    router.refresh()
                  }
                })
              }
            >
              Rad etish va xabar berish
            </button>
          )}
        </div>
      )}
    </>
  )
}
