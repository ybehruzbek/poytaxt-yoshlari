import type { InboxSlug } from '@/lib/boshqaruv/inbox-config'

/**
 * Bir nechta yozuvga birdan berish mumkin bo‘lgan holatlar. “Qabul” va “rad” (a’zolik, volontyorlik, yetakchi, bosqich, yutuq)
 * hamda “suhbatga taklif” bu yerda yo‘q: ular guvohnoma beradi, bekor qiladi yoki odamga qaror yuboradi.
 */
export const OMMAVIY: Partial<Record<InboxSlug, string[]>> = {
  appeals: ['jarayonda'], // murojaat faqat javob bilan yopiladi (IjroBlok.tsx)
  memberships: ['yuborildi', 'takror'],
  volunteers: ['takror'],
  'text-errors': ['tuzatildi', 'rad'],
}
