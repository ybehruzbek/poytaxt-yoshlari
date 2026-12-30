const D = {
  koordinator: 'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4',
  yetakchi: 'M12 3.5l2.5 5.200 5.700.8-4.100 4 1 5.700-5.100-2.700-5.100 2.700 1-5.700-4.100-4 5.700-.8z',
  volontyor: 'M12 20s-7.5-4.600-7.5-10A4.200 4.200 0 0112 7.400 4.200 4.200 0 0119.5 10c0 5.400-7.5 10-7.5 10z',
  xat: 'M4 6h16v12H4zM4 7l8 6 8-6',
  yukla: 'M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5v2.5M20 14v2.5M14 20h2.5M20 20v-.01',
  odam: 'M12 11.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM5 20c0-3.8 3-6 7-6s7 2.200 7 6',
  ariza: 'M6 3h8l4 4v14H6zM9 12h6M9 16h4',
  uy: 'M4 11l8-7 8 7v9h-5.5v-5.5h-5V20H4z',
  taqvim: 'M4 6.5h16V20H4zM4 11h16M8 4v4M16 4v4',
  suhbat: 'M4 5h16v11.5H9.5L5.5 20v-3.5H4z',
  karta: 'M3 6h18v12H3zM3 10h18M7 15h4',
  bino: 'M4 20V9l8-5 8 5v11M4 20h16M9 20v-6h6v6',
  shahar: 'M4 20V8h7v12M11 20V4h9v16M4 20h16M14.5 8h2M14.5 12h2M14.5 16h2M7 12h1M7 16h1',
  ogoh: 'M12 4l9 16H3zM12 10v4.5M12 17.5v.01',
} as const
export type BelgiNomi = keyof typeof D
export const Belgi = ({ n }: { n: BelgiNomi }) => (
  <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={D[n]} />
  </svg>
)
