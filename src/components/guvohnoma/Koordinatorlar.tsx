'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { koordinatorJavob } from '@/app/(frontend)/actions/officer'
import { NET_ERR, safeCall } from '@/lib/net'

type Ariza = { id: number; name: string; lavozim: string }

/** Yetakchi o‘z tashkilotidagi koordinatorlarning arizasini tasdiqlaydi yoki rad etadi */
export function Koordinatorlar({ token, arizalar }: { token: string; arizalar: Ariza[] }) {
  const router = useRouter()
  const [xabar, setXabar] = useState<{ t: string; ok: boolean } | null>(null)
  const [pending, start] = useTransition()
  const javob = (id: number, ha: boolean) =>
    start(async () => {
      const r = await safeCall(() => koordinatorJavob(token, id, ha), { ok: false, message: NET_ERR })
      setXabar({ t: r.message, ok: r.ok })
      router.refresh()
    })
  return (
    <div>
      {xabar && (
        <p className={xabar.ok ? 'gv-xabar' : 'gv-xabar is-xato'} role="status">
          {xabar.t}
        </p>
      )}
      {arizalar.length === 0 ? (
        <p>Ko‘rib chiqilishi kerak bo‘lgan ariza yo‘q.</p>
      ) : (
        <>
          <p>Faqat tashkilotingizda tayinlangan koordinatorlarni tasdiqlang. Yakuniy qarorni Kengash qabul qiladi.</p>
          <ul className="gv-koord">
            {arizalar.map((a) => (
              <li key={a.id}>
                <div>
                  <b>{a.name}</b>
                  <span>{a.lavozim}</span>
                </div>
                <div className="gv-tugma">
                  <button type="button" className="btn btn-primary" disabled={pending} onClick={() => javob(a.id, true)}>
                    Tasdiqlash
                  </button>
                  <button type="button" className="btn btn-ghost" disabled={pending} onClick={() => javob(a.id, false)}>
                    Rad etish
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
