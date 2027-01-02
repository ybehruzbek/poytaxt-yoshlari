const D = {
  umumiy: 'M4 11l8-7 8 7v9H4z',
  statistika: 'M4 4v16h16M8 14l4-4 3 3 5-6',
  materiallar: 'M5 4h10l4 4v12H5zM8 12h8M8 16h6',
  azolar: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 010 6.6M18 14.4c2.1.8 3.5 2.8 3.5 5.6',
  xabarlar: 'M4 5h16v11H9l-5 4z',
  murojaatlar: 'M4 6h16v12H4zM4 7l8 6 8-6',
  elon: 'M4 10v4h3l8 4V6l-8 4zM18.5 9.5a4 4 0 010 5',
  koordinatorlar: 'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4',
  bosqichlar: 'M5 20V11M12 20V4M19 20v-6',
  ariza: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.3l6.1-.7z',
  tarix: 'M4 12a8 8 0 108-8 8.5 8.5 0 00-6.5 3.2M4 4v4h4M12 8v4.5l3 1.8',
  malumotlarim: 'M12 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM5 20c0-3.8 3-6 7-6s7 2.2 7 6',
  sozlamalar: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  karta: 'M3 6h18v12H3zM3 10h18M7 15h4',
  taqvim: 'M4 6.5h16V20H4zM4 11h16M8 4v4M16 4v4',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18v2M18 18h2v2h-2z',
  tuzilma: 'M12 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM5 20c.7-3.700 3.400-5.500 7-5.500s6.300 1.800 7 5.500M4.500 11.500a2.300 2.300 0 111-4.300M19.500 11.500a2.300 2.300 0 10-1-4.300',
  boshqa: 'M5 12h.01M12 12h.01M19 12h.01',
} as const
export type BelgiNomi = keyof typeof D
export const Belgi = ({ n }: { n: BelgiNomi }) => (
  <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth={n === 'boshqa' ? 3 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={D[n]} />
  </svg>
)
