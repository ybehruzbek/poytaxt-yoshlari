'use client'

import { useState } from 'react'

import { Icon } from '../Icon'

/** Saralash tanlagichlari: keng ekranda qatorda turadi, telefonda bitta tugmaga yig‘iladi — ro‘yxat birinchi ekranda ko‘rinsin */
export function Filtrlar({ soni, children }: { soni: number; children: React.ReactNode }) {
  const [ochiq, setOchiq] = useState(false)
  return (
    <div className={ochiq ? 'fyig is-open' : 'fyig'}>
      <button type="button" className="btn btn-ghost btn-sm fyig__t" aria-expanded={ochiq} onClick={() => setOchiq((o) => !o)}>
        <Icon name="list" size={16} />
        Saralash{soni > 0 && `: ${soni} ta shart`}
        <Icon name="down" size={16} />
      </button>
      <div className="fyig__ich">{children}</div>
    </div>
  )
}
