import Link from 'next/link'

import type { Kishi } from '@/lib/boshqaruv/tashkilot'

/** Kartadagi qisqa ro‘yxat: uzuni yig‘iladi */
export function Royxatcha({ t, l, yoq }: { t: string; l: Kishi[]; yoq: string }) {
  const qator = (x: Kishi) => (
    <li key={x.id}>
      <Link href={x.href} prefetch={false}>
        <span>
          <b>{x.ism}</b>
          {x.izoh && <small>{x.izoh}</small>}
        </span>
        {x.belgi && <span className={`pill no-dot t-${x.belgi.tone}`}>{x.belgi.t}</span>}
      </Link>
    </li>
  )
  return (
    <section className="card">
      <h3>
        {t} {l.length > 0 && <em>{l.length}</em>}
      </h3>
      {l.length === 0 ? (
        <p className="empty">{yoq}</p>
      ) : (
        <>
          <ul className="karta__r">{l.slice(0, 6).map(qator)}</ul>
          {l.length > 6 && (
            <details>
              <summary>Yana {l.length - 6} tasi</summary>
              <ul className="karta__r">{l.slice(6).map(qator)}</ul>
            </details>
          )}
        </>
      )}
    </section>
  )
}
