/** Volontyor darajalari (2026-12-28 da tasdiqlangan): rahbarlikka qarab. Server ham, brauzer ham ishlatadi */
export const VOL_DARAJA = [
  { v: 'volontyor', t: 'Volontyor', d: 'Volontyorlikka arizasi qabul qilingan, tadbirlarda qatnashadi.' },
  { v: 'lider', t: 'Lider volontyor', d: 'Volontyorlar jamoasini boshqaradi (10–15 kishi).' },
  { v: 'bosh', t: 'Bosh volontyor', d: 'Bitta yo‘nalishdagi jamoalarni birlashtiradi.' },
] as const
export type VolDaraja = (typeof VOL_DARAJA)[number]['v']
export const isVolDaraja = (x: unknown): x is VolDaraja => VOL_DARAJA.some((d) => d.v === x)
export const volDarajaNomi = (v: unknown) => (VOL_DARAJA.find((d) => d.v === v) ?? VOL_DARAJA[0]).t

export type Soat = { id?: string | null; date: string; title: string; task?: string | null; hours: number; by?: string | null }
export const jamiSoat = (l: Soat[] | null | undefined) => Math.round((l ?? []).reduce((s, x) => s + (x.hours || 0), 0) * 10) / 10
export const SOAT_MAX = 24

/** Guvohnoma bir yilga beriladi: sanadan bir yil o‘tib, bir kun oldin tugaydi */
export function volMuddat(sana: string): string {
  const [y, o, k] = sana.split('-').map(Number)
  return new Date(Date.UTC(y + 1, o - 1, k) - 86400000).toISOString().slice(0, 10)
}

type Toliq = { lastName?: string | null; firstName?: string | null; patronymic?: string | null; birthDate?: string | null; photo?: unknown }
/** Guvohnoma uchun yetishmayotgan ma’lumotlar (eski shakldagi arizalarda ism bitta maydonda, sana va surat yo‘q) */
export const yetishmaydi = (v: Toliq) => [!v.lastName || !v.firstName || !v.patronymic ? 'ism-familiyasi (alohida)' : '', !v.birthDate ? 'tug‘ilgan sanasi' : '', !v.photo ? 'surati' : ''].filter(Boolean)
