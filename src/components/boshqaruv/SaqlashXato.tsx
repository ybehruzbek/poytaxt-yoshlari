'use client'

import { YANGILANDI } from './amal'
import { Icon } from './Icon'

export type SaqlashXatosi = { t: string; eskirgan?: boolean }

/** Saqlanmagani haqidagi yozuv: xodim nima qilishni tanlaguncha shaklning tepasida turadi */
export function SaqlashXato({ x, band, ustiga }: { x: SaqlashXatosi | null; band: boolean; ustiga: () => void }) {
  if (!x) return null
  return (
    <div className="err form-err form-err--amal" role="alert">
      <Icon name="alert" size={18} />
      <span>{x.t}</span>
      {x.eskirgan && (
        <span className="form-err__amal">
          <a className="btn btn-sm btn-ghost" href="" target="_blank" rel="noopener noreferrer">
            Yangi holatini ko‘rish
          </a>
          <button type="button" className="btn btn-sm btn-ghost" disabled={band} onClick={ustiga}>
            Mening nusxamni saqlash
          </button>
        </span>
      )}
      {x.t === YANGILANDI && (
        <span className="form-err__amal">
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => window.location.reload()}>
            Sahifani yangilash
          </button>
        </span>
      )}
    </div>
  )
}
