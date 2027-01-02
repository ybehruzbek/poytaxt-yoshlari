/** Kabinet bo‘limlari: manzil, nomi va belgisi */
export const BOLIMLAR = [
  { v: '', t: 'Umumiy', d: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z' },
  { v: 'xabarlar', t: 'Xabarlar', d: 'M4 5h16v11.5H9.5L5.5 20v-3.5H4z' },
  { v: 'tadbirlar', t: 'Tadbirlar', d: 'M4 6.5h16V20H4zM4 11h16M8 4v4M16 4v4' },
  { v: 'malumotlarim', t: 'Ma’lumotlarim', d: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 20c1-4 4-6 8-6s7 2 8 6' },
  { v: 'anketa', t: 'Anketam', d: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h5' },
  { v: 'guvohnomalarim', t: 'Guvohnomalarim', d: 'M3 6h18v12H3zM3 10h18M7 15h4' },
  { v: 'faoliyatim', t: 'Faoliyatim', d: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 2' },
  { v: 'yutuqlarim', t: 'Yutuqlarim', d: 'm12 4 2.500 5 5.500.8-4 3.900 1 5.500-5-2.600-5 2.600 1-5.500-4-3.900 5.500-.8z' },
  { v: 'tuzilmam', t: 'Tuzilmam', d: 'M12 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7M5 20c.7-3.700 3.400-5.500 7-5.500s6.300 1.800 7 5.500M4.500 11.500a2.300 2.300 0 1 1 1-4.300M19.500 11.500a2.300 2.300 0 1 0-1-4.300' },
  { v: 'qr-sahifam', t: 'QR sahifam', d: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18v2M18 18h2v2h-2z' },
  { v: 'arizalarim', t: 'Arizalarim', d: 'M4 5h16v11H9l-5 4z' },
  { v: 'sozlamalar', t: 'Sozlamalar', d: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4' },
] as const
export type Bolim = (typeof BOLIMLAR)[number]['v']

export const Belgi = ({ d, s = 20 }: { d: string; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)
export const YUKLA = 'M12 4v11m-4-4 4 4 4-4M5 20h14'
