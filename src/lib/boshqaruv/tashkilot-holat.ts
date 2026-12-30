/** Yetakchisi yo‘q OTT bilan ishlash bosqichlari (server va brauzer) */
export const ISH_HOLATI = [
  { v: '', t: 'Ish boshlanmagan' },
  { v: 'aloqa', t: 'Bog‘lanildi' },
  { v: 'nomzod', t: 'Nomzod aniqlandi' },
  { v: 'saylov', t: 'Saylov yig‘ilishi belgilandi' },
  { v: 'ariza', t: 'Guvohnoma arizasi kutilmoqda' },
] as const
export const ishHolati = (v: unknown) => ISH_HOLATI.find((x) => x.v === v)?.t ?? ISH_HOLATI[0].t
export const isIshHolati = (v: unknown): v is string => ISH_HOLATI.some((x) => x.v === v)
