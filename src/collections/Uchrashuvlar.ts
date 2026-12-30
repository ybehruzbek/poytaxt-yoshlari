import type { CollectionConfig } from 'payload'

const yopiq = { read: () => false, create: () => false, update: () => false, delete: () => false }
const tanlov = (l: readonly string[]) => l.map((v) => ({ label: v, value: v }))

/**
 * Tadbirga taklif, ro‘yxat va davomat (lib/tadbir). Saytdagi “Tadbirlar” arxividan (events) alohida: bu yerda odamlar bilan ish yuritiladi.
 * MAXFIY: faqat server kodi va “Tadbirlar” bo‘limi (/boshqaruv/tadbirlar).
 */
export const Meets: CollectionConfig = {
  slug: 'meets',
  admin: { hidden: true },
  access: yopiq,
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'text', type: 'textarea' },
    { name: 'start', type: 'date', required: true, index: true },
    { name: 'end', type: 'date', required: true },
    { name: 'place', type: 'text', required: true },
    { name: 'map', type: 'text' }, // xaritadagi havola
    { name: 'status', type: 'select', required: true, defaultValue: 'qoralama', index: true, options: tanlov(['qoralama', 'ochiq', 'yopiq', 'yakunlandi', 'bekor']) },
    { name: 'audience', type: 'select', required: true, defaultValue: 'hamma', options: tanlov(['hamma', 'talaba', 'oquvchi', 'ishlaydi', 'koordinator', 'tashkilot']) },
    { name: 'places', type: 'json' }, // audience=tashkilot: tashkilotlar nomi
    { name: 'limit', type: 'number' }, // joylar soni; bo‘sh — cheklanmagan
    { name: 'friends', type: 'checkbox', defaultValue: true }, // a’zo do‘stini taklif qila oladi
    { name: 'secret', type: 'text', required: true }, // zaldagi almashib turadigan QR kod kaliti
    { name: 'inviteAt', type: 'date' }, // bot orqali taklif boshlangan vaqt
    { name: 'inviteDone', type: 'checkbox', defaultValue: false },
    { name: 'sabab', type: 'textarea' }, // nega bekor qilingani: yozilganlarga yuboriladi
    { name: 'by', type: 'text' },
  ],
}

/** Tadbirga taklif qilingan yoki yozilgan odam: javobi, uni kim chaqirgani, kelgani, yordami */
export const MeetPeople: CollectionConfig = {
  slug: 'meet-people',
  admin: { hidden: true },
  access: yopiq,
  fields: [
    { name: 'meet', type: 'relationship', relationTo: 'meets', required: true, index: true },
    { name: 'chat', type: 'relationship', relationTo: 'tg-chats', index: true }, // bo‘sh — xodim qo‘lda qo‘shgan, Telegrami yo‘q
    { name: 'key', type: 'text', required: true, unique: true }, // tadbir:chat — bir odam bir marta
    { name: 'token', type: 'text', required: true, unique: true }, // shaxsiy QR kod va do‘st taklifi havolasi
    { name: 'name', type: 'text' },
    { name: 'place', type: 'text' },
    { name: 'phone', type: 'text' },
    { name: 'status', type: 'select', required: true, defaultValue: 'taklif', index: true, options: tanlov(['taklif', 'boradi', 'navbat', 'bormaydi']) },
    { name: 'answeredAt', type: 'date' },
    { name: 'inviter', type: 'relationship', relationTo: 'tg-chats', index: true }, // kim chaqirgan
    { name: 'cameAt', type: 'date', index: true },
    { name: 'cameHow', type: 'select', options: tanlov(['qr', 'zal', 'qolda']) },
    { name: 'cameBy', type: 'text' },
    { name: 'role', type: 'select', required: true, defaultValue: 'qatnashchi', options: tanlov(['qatnashchi', 'yordamchi', 'volontyor', 'tashkilotchi']) },
    { name: 'hours', type: 'number' }, // volontyorlik soati
    { name: 'hoursAdded', type: 'checkbox', defaultValue: false }, // soat volontyor daftarchasiga o‘tgan
    { name: 'scanner', type: 'checkbox', defaultValue: false }, // davomatni belgilay oladi
    { name: 'rating', type: 'number' }, // tadbirga bahosi, 1–5
    { name: 'feedback', type: 'textarea' },
    { name: 'sent', type: 'text' }, // yuborilgan xabarlar: “t” taklif, “k” bir kun oldin, “b” o‘sha kuni, “r” rahmat; “o” — o‘zgarish xabari hali yuborilmagan
  ],
}
