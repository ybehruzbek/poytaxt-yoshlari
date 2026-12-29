'use client'

import './xatolar.css'

type Holat = { ok: boolean; message?: string; errors?: Partial<Record<string, string>> } | null

/** Ariza yuborilmasa, sababi nomma-nom yoziladi; bosilsa, o‘sha maydonga o‘tiladi. Tuzatilgan band ro‘yxatdan chiqadi */
export function Xatolar({ state, sinf = 'az-msg' }: { state: Holat; sinf?: string }) {
  if (!state || state.ok) return null
  const l = Object.entries(state.errors ?? {}).filter((x): x is [string, string] => !!x[1])
  if (!l.length) return state.errors ? null : <p className={sinf} role="alert">{state.message}</p>
  const ot = (e: React.MouseEvent<HTMLButtonElement>, k: string) => {
    const f = e.currentTarget.form
    const joy = f?.querySelector<HTMLElement>(`[data-maydon="${k}"]`) ?? f?.querySelector<HTMLElement>(`[name="${k}"]`)
    ;(joy?.parentElement ?? joy)?.scrollIntoView({ block: 'center' })
    ;(joy?.matches('input, select, textarea') ? joy : (joy?.querySelector<HTMLElement>('[aria-invalid="true"], [data-xato]') ?? joy?.querySelector<HTMLElement>('input:not([type="hidden"]), select, button')))?.focus({ preventScroll: true })
  }
  return (
    <div className={`${sinf} xatolar`} role="alert">
      <p>Hali yuborilmadi. Quyidagilarni to‘g‘rilang:</p>
      <ul>
        {l.map(([k, t]) => (
          <li key={k}>
            <button type="button" onClick={(e) => ot(e, k)}>
              {t}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
