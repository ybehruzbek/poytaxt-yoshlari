import Link from 'next/link'
import type { ReactNode } from 'react'

import { Belgi, type BelgiNomi } from './Belgi'

/** Ro‘yxat qatori: belgi, nom, izoh yoki qiymat */
export const Qator = ({ b, t, izoh, qiymat, href, rasm, asl }: { b?: BelgiNomi; t: string; izoh?: string; qiymat?: string; href: string; rasm?: ReactNode; /** izoh — odam yozgan matn: tarjima qilinmaydi */ asl?: boolean }) => {
  const ich = (
    <>
      {rasm ?? (b && <Belgi n={b} />)}
      <span>
        <b>{t}</b>
        {izoh && <small data-asl={asl ? '' : undefined}>{izoh}</small>}
      </span>
      {qiymat && <em>{qiymat}</em>}
      <svg className="il-ong" viewBox="0 0 8 14" width="8" height="14" aria-hidden="true"><path d="M1 1l6 6-6 6" /></svg>
    </>
  )
  return <li>{href.startsWith('/') ? <Link href={href} prefetch={false}>{ich}</Link> : <a href={href}>{ich}</a>}</li>
}
