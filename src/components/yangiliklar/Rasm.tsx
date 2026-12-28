/* eslint-disable @next/next/no-img-element -- srcset lib/news.ts da tuziladi: <Image> asl nisbat va --r o‘zgaruvchisini bilmaydi */

import type { CSSProperties } from 'react'

import { nusxalar } from '@/lib/news'

/**
 * Yangilik rasmi o‘z shaklida (kesilmaydi): `Shakl` bilan bir xil ko‘rinish, lekin brauzer ekranga mos nusxani oladi.
 * `birinchi` — sahifa ochilganda ko‘rinadigan asosiy rasm: kechiktirilmasdan, birinchi navbatda yuklanadi.
 */
export function Rasm({
  src,
  eni,
  alt,
  nisbat,
  sizes,
  className = '',
  birinchi = false,
}: {
  src: string
  eni?: number
  alt: string
  nisbat: number
  sizes: string
  className?: string
  birinchi?: boolean
}) {
  return (
    <span className={`shakl ${className}`} style={{ '--quti': nisbat } as CSSProperties}>
      {src ? (
        <img
          sizes={sizes}
          srcSet={nusxalar(src, eni)}
          src={src}
          alt={alt}
          loading={birinchi ? 'eager' : 'lazy'}
          fetchPriority={birinchi ? 'high' : undefined}
          decoding="async"
          style={{ '--r': nisbat } as CSSProperties}
        />
      ) : null}
    </span>
  )
}
