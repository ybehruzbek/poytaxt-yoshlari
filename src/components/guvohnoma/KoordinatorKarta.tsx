import type { ReactNode } from 'react'

export type KoordinatorMalumot = { tur: string; belgi: 'yonalish' | 'bosh' | 'fakultet'; asosiy: string; fakultet: string; name: string }

/** Koordinatorning turi (belgi), yo‘nalishi yoki fakulteti (sarlavha) va ismi — bir qarashda ajralib turadi */
export function KoordinatorKarta({ a, surat, malumot = [], pastki, children }: { a: KoordinatorMalumot; pastki?: ReactNode; surat?: string; malumot?: (readonly [string, string])[]; children?: ReactNode }) {
  return (
    <article className="kb-k">
      {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy surat, umumiy rasm keshiga tushmasin */}
      <div className="kb-s">{surat && <img src={surat} width={240} height={320} alt={a.name} />}</div>
      <div className="kb-m">
        <span className={`kb-tur is-${a.belgi}`}>{a.tur}</span>
        <h3>{a.asosiy}</h3>
        {a.fakultet && <p className="kb-fak">{a.fakultet}</p>}
        <p className="kb-ism">{a.name}</p>
        <dl>
          {malumot.map(([t, v]) =>
            v ? (
              <div key={t}>
                <dt>{t}</dt>
                <dd>{v}</dd>
              </div>
            ) : null,
          )}
        </dl>
      </div>
      {children && <div className="kb-amal">{children}</div>}
      {pastki && <div className="kb-past">{pastki}</div>}
    </article>
  )
}
