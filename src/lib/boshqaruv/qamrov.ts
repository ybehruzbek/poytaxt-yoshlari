/** Talaba a’zolarning OTTdagi talabalar soniga nisbati, foizda. Son kiritilmagan bo‘lsa — null */
export const qamrov = (azo: number, talaba: number | null | undefined): number | null => (talaba && talaba > 0 ? (azo / talaba) * 100 : null)

/** “2,4%”; 1 foizdan kichigi yuzdan birgacha (“0,08%”), aks holda ko‘p OTT “0%” bo‘lib qolardi */
export const foizMatn = (f: number | null): string => {
  if (f === null) return '–'
  if (f > 0 && f < 0.01) return '0,01% dan kam'
  return `${f.toFixed(f < 1 ? 2 : 1).replace(/\.?0+$/, '').replace('.', ',')}%`
}
