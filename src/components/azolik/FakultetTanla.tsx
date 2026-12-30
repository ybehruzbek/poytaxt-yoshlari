'use client'

import { useEffect, useState } from 'react'

import { fakultetRoyxati } from '@/app/(frontend)/actions/officer'
import { FAKULTET_MAX } from '@/lib/guvohnoma/lavozim'
import { safeCall } from '@/lib/net'

/** Fakultet tayyor ro‘yxatdan tanlanadi, shunda bitta fakultet turlicha yozilib qolmaydi. Ro‘yxatda bo‘lmasa, nomi yoziladi va uni yetakchi tekshiradi */
export function FakultetTanla({ joy, xato }: { joy: string; xato?: string }) {
  const [l, setL] = useState<string[] | null>(null)
  const [v, setV] = useState('')
  useEffect(() => {
    let bekor = false
    if (joy) void safeCall(() => fakultetRoyxati(joy), []).then((r) => !bekor && setL(r))
    return () => {
      bekor = true
    }
  }, [joy])
  const yoz = v === 'boshqa' || l?.length === 0
  return (
    <>
      {!(l?.length === 0) && (
        <label className="az-field" data-maydon="faculty">
          <span>
            Fakulteti <i aria-hidden="true">*</i>
          </span>
          <select name="faculty" value={v} disabled={!l} onChange={(e) => setV(e.target.value)} aria-invalid={xato && !yoz ? true : undefined}>
            <option value="" disabled>
              {!joy ? 'Avval oliy ta’lim tashkilotini tanlang' : l ? 'Tanlang' : 'Yuklanmoqda…'}
            </option>
            {l?.map((x) => (
              <option key={x}>{x}</option>
            ))}
            <option value="boshqa">Ro‘yxatda yo‘q</option>
          </select>
          {xato && !yoz && <small className="az-err">{xato}</small>}
        </label>
      )}
      {yoz && (
        <label className="az-field" data-maydon="faculty">
          <span>
            Fakultet nomi <i aria-hidden="true">*</i>
          </span>
          <input name={v === 'boshqa' ? 'facultyOther' : 'faculty'} maxLength={FAKULTET_MAX} placeholder="Menejment fakulteti" aria-invalid={xato ? true : undefined} />
          <small className="az-izoh">Rasmiy nomini qisqartirmasdan yozing.</small>
          {xato && <small className="az-err">{xato}</small>}
        </label>
      )}
      {yoz && xato?.includes('o‘xshash') && (
        <label className="az-check">
          <input type="checkbox" name="facultyAniq" />
          <span>Bu boshqa fakultet, nomini to‘g‘ri yozdim</span>
        </label>
      )}
    </>
  )
}
