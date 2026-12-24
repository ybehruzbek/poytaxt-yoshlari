/* eslint-disable @next/next/no-img-element -- rasmlar Payload'dan tayyor o'lchamda (WebP) keladi */

import type { CSSProperties } from 'react'

/** Kengash plakatlari shabloni nisbati (2000×1414). Rasm o‘lchami noma’lum bo‘lsa ham shu olinadi. */
export const SHABLON = 1.4142

/** nisbat (eni / bo‘yi) bo‘yicha: kvadrat va tik rasmlar “tik” hisoblanadi */
export const tikmi = (nisbat: number) => nisbat < 1.15

/**
 * Rasm o‘z shaklida: kesilmaydi va xiralashtirilmaydi. Quti hamma kartada bir xil (qatorlar tekis turadi),
 * yotiq shablon uni to‘liq egallaydi, kvadrat va tik rasm esa o‘z nisbatida markazda turadi.
 */
export function Shakl({ src, alt, nisbat, className = '' }: { src: string; alt: string; nisbat: number; className?: string }) {
  return (
    <span className={`shakl ${className}`} style={{ '--quti': nisbat } as CSSProperties}>
      {src ? <img src={src} alt={alt} loading="lazy" decoding="async" style={{ '--r': nisbat } as CSSProperties} /> : null}
    </span>
  )
}
