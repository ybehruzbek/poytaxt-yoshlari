/* eslint-disable @next/next/no-img-element -- kichik portret, oldindan siqilgan WebP */
import type { Soha } from './data'

/** Portret; surat bo'lmasa — soha rangidagi siluet */
export function Portret({
  soha,
  ayol,
  img,
  name,
}: {
  soha: Soha
  ayol?: boolean
  img?: string
  name?: string
}) {
  if (img)
    return (
      <span className={`ym-ph ym-${soha}`}>
        <img src={img} alt={name ?? ''} />
      </span>
    )
  return (
    <span className={`ym-ph ym-${soha}`} role="img" aria-label="Surat joyi">
      <svg viewBox="0 0 160 190" aria-hidden="true">
        {ayol && (
          <path d="M46 74c0-28 14-46 34-46s34 18 34 46c0 20 4 34 10 44H36c6-10 10-24 10-44Z" />
        )}
        <circle cx="80" cy="72" r="30" />
        <path d="M12 190c2-42 28-66 68-66s66 24 68 66Z" />
      </svg>
    </span>
  )
}
