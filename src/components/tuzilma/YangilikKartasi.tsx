import type { ReactNode } from 'react'

import { nuqtali } from '@/lib/guvohnoma/muddat'
import type { Yangilik } from '@/lib/tuzilma/baza'

/** Yangilik kabinet va panelda: suratlari, matni va ostida amallar */
export const YangilikKartasi = ({ x, ust, children }: { x: Yangilik; ust?: ReactNode; children?: ReactNode }) => (
  <article className="tz-yang">
    {ust}
    {x.suratlar.length > 0 && (
      <div className="tz-yang__r">
        {/* eslint-disable-next-line @next/next/no-img-element -- ruxsat bilan beriladigan rasm */}
        {x.suratlar.map((s) => <a key={s} href={`/api/tuzilma/rasm/${s}`} target="_blank" rel="noopener noreferrer"><img src={`/api/tuzilma/rasm/${s}?k=480`} alt="" loading="lazy" /></a>)}
      </div>
    )}
    <h3 data-asl="">{x.title}</h3>
    <small>{nuqtali(x.day)}</small>
    <p data-asl="" className="tz-matn">{x.text}</p>
    {x.link && <p><a href={x.link} target="_blank" rel="noopener noreferrer nofollow">{x.link.replace(/^https?:\/\//, '').slice(0, 60)}</a></p>}
    {children}
  </article>
)
