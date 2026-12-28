import 'server-only'

import royxat from '@/config/muassasalar.json'

/** Shu tuman yoki shahardagi maktab, litsey, texnikum va boshqa muassasalar (scripts/muassasalar.mjs) */
export const muassasalar = (hudud: string, tuman: string): string[] => {
  const h = royxat as Record<string, Record<string, string[]>>
  return Object.hasOwn(h, hudud) && Object.hasOwn(h[hudud], tuman) ? h[hudud][tuman] : []
}
