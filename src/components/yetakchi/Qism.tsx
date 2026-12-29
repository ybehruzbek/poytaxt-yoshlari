import type { ReactNode } from 'react'

export const Bosh = ({ t, izoh, children }: { t: string; izoh?: string; children?: ReactNode }) => (
  <header className="yk-bosh">
    <div>
      <h1>{t}</h1>
      {izoh && <p>{izoh}</p>}
    </div>
    {children && <div className="yk-amal">{children}</div>}
  </header>
)

const RANG: Record<string, string> = { faol: 'yashil', tashabbuskor: 'sariq', peshqadam: 'toq' }
export const Bosqich = ({ t, d }: { t: string; d: string }) => <span className={`yk-n ${RANG[d] ?? ''}`}>{t}</span>

/** A’zoning surati yoki ismining bosh harflari */
export const Rasm = ({ src, ism, k = 40 }: { src?: string; ism: string; k?: number }) => (
  <span className="yk-rasm" style={{ width: k, height: k }}>
    {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy surat, umumiy rasm keshiga tushmasin */}
    {src ? <img src={src} alt="" loading="lazy" /> : ism.split(/\s+/).slice(0, 2).map((w) => w[0]).join('')}
  </span>
)

const TZ = { timeZone: 'Asia/Tashkent' } as const
/** Bugun — soati, oldin — sanasi */
export function vaqt(s: string): string {
  const d = new Date(s)
  const kun = (x: Date) => x.toLocaleDateString('en-CA', TZ)
  if (kun(d) === kun(new Date())) return d.toLocaleTimeString('en-GB', { ...TZ, hour: '2-digit', minute: '2-digit' })
  if (kun(d) === kun(new Date(Date.now() - 86_400_000))) return 'Kecha'
  const [y, o, k] = kun(d).split('-')
  return `${k}.${o}.${y}`
}
export const soat = (s: string) => new Date(s).toLocaleTimeString('en-GB', { ...TZ, hour: '2-digit', minute: '2-digit' })
