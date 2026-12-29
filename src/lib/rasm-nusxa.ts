/** public/img/odamlar dagi suratning ekranga mos nusxalari: telefon 70 KB o‘rniga 15–38 KB oladi (320, 560 va to‘liq o‘lcham) */
export const odamNusxalari = (src: string, eni: number) => {
  const b = src.replace(/\.webp$/, '')
  return `${b}-320.webp 320w, ${b}-560.webp 560w, ${src} ${eni}w`
}

/**
 * Panelda yuklangan yoki public/img dagi suratning kichik nusxalari (next/image xizmati orqali). Eni ruxsat etilganlardan
 * tanlanadi (next.config.ts). Tashqi manzil, vektor va bo‘sh qiymatda nusxa yo‘q: brauzer `src` ni oladi.
 */
export const suratNusxalari = (src: string | null | undefined, enlar: number[]) =>
  src && /^\/(api\/media\/file|img)\/.+\.(webp|jpe?g|png)$/i.test(src)
    ? enlar.map((w) => `/_next/image?url=${encodeURIComponent(src)}&w=${w}&q=75 ${w}w`).join(', ')
    : undefined
