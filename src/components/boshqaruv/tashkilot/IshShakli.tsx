'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'

import { ishSaqla } from '@/lib/boshqaruv/tashkilot-actions'
import { ISH_HOLATI } from '@/lib/boshqaruv/tashkilot-holat'

import { xato } from '../amal'
import { xabar } from '../Xabar'

/** Yetakchi saylash ishi: qaysi bosqichda, kim mas’ul, nima kelishilgan */
export function IshShakli({ ott, ish }: { ott: string; ish: { holat: string; masul: string; izoh: string; kim: string; vaqt: string } }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <form
      className="ishsh"
      method="post"
      onSubmit={(e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        start(async () => {
          const r = await ishSaqla(ott, { holat: String(f.get('holat') ?? ''), masul: String(f.get('masul') ?? ''), izoh: String(f.get('izoh') ?? '') }).catch(xato)
          xabar(r.message, !r.ok)
          if (r.ok) router.refresh()
        })
      }}
    >
      <h3>Yetakchi saylash ishi</h3>
      <label>
        Holati
        <select className="inp" name="holat" defaultValue={ish.holat}>
          {ISH_HOLATI.map((x) => (
            <option key={x.v} value={x.v}>
              {x.t}
            </option>
          ))}
        </select>
      </label>
      <label>
        Mas’ul xodim
        <input className="inp" name="masul" defaultValue={ish.masul} maxLength={120} />
      </label>
      <label className="is-keng">
        Izoh
        <textarea className="inp" name="izoh" rows={2} defaultValue={ish.izoh} maxLength={2000} placeholder="Kim bilan gaplashilgani, yig‘ilish sanasi" />
      </label>
      <div className="is-keng">
        <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
          {pending ? 'Saqlanmoqda…' : 'Saqlash'}
        </button>
        {ish.kim && (
          <small>
            Oxirgi o‘zgarish: {ish.kim}, {ish.vaqt}
          </small>
        )}
      </div>
    </form>
  )
}
