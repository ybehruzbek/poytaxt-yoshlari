/** Suratni olib tashlash sabablari: panelda bitta bosishda tanlanadi, egasiga `x` matni boradi. Server ham, brauzer ham ishlatadi */
export const SURAT_SABABI = [
  { v: 'fon', t: 'Foni oq emas', x: 'surat foni toza oq emas' },
  { v: 'yuz', t: 'Yuz burilgan yoki egilgan', x: 'yuz to‘g‘riga qaramagan yoki bosh qiyshaygan' },
  { v: 'kadr', t: 'Yuz uzoq yoki kesilgan', x: 'yuz juda uzoqda yoki kadrga to‘liq tushmagan' },
  { v: 'sifat', t: 'Xira yoki rangi buzilgan', x: 'surat yetarli darajada tiniq emas yoki ranglari buzilgan' },
  { v: 'begona', t: 'Odam surati emas', x: 'bu guvohnoma egasining hujjat surati emas' },
  /** rasmiy kiyim faqat yetakchi va koordinatorga majburiy */
  { v: 'kiyim', t: 'Kiyim rasmiy emas', x: 'kiyim rasmiy emas yoki suratda ko‘rinmaydi', rahbar: true },
] as const
export type SuratSababi = (typeof SURAT_SABABI)[number]['v']
export const isSuratSababi = (x: unknown): x is SuratSababi => SURAT_SABABI.some((s) => s.v === x)
export const suratSabablari = (rahbar: boolean) => SURAT_SABABI.filter((s) => rahbar || !('rahbar' in s))
export const SURAT_SAHIFADA = 60
