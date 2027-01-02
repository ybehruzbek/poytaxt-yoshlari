import type { CollectionConfig } from 'payload'

/**
 * Yetakchi kabineti: a’zolar bilan yozishma, murojaatlar, e’lonlar va Kengash tasdig‘ini kutayotgan o‘zgarishlar.
 * MAXFIY: REST orqali hech kim o‘qimaydi va yozmaydi — faqat server kodi (lib/yetakchi). Administrator panelda ko‘radi.
 */
const yopiq = { read: () => false, create: () => false, update: () => false, delete: () => false }
const tanlov = (l: readonly string[]) => l.map((v) => ({ label: v, value: v }))

/** Bitta a’zo bilan yozishma yoki bitta murojaat */
export const LeaderThreads: CollectionConfig = {
  slug: 'leader-threads',
  admin: { hidden: true },
  access: yopiq,
  hooks: {
    // oldindan: xabarlar suhbatga majburiy bog‘langan, suhbat ulardan keyin o‘chadi
    beforeDelete: [({ req, id }) => req.payload.delete({ collection: 'leader-messages', where: { thread: { equals: id } }, req, overrideAccess: true }).then(() => undefined)],
  },
  fields: [
    { name: 'kind', type: 'select', required: true, options: tanlov(['xabar', 'murojaat']), index: true },
    { name: 'place', type: 'text', required: true, index: true }, // OTT: murojaat yetakchi almashsa ham tashkilotda qoladi
    { name: 'leaderChat', type: 'relationship', relationTo: 'tg-chats', required: true, index: true }, // yozishma esa faqat shu yetakchiga ko‘rinadi
    { name: 'member', type: 'relationship', relationTo: 'memberships', index: true },
    { name: 'chat', type: 'relationship', relationTo: 'tg-chats', required: true, index: true },
    { name: 'name', type: 'text', required: true },
    { name: 'topic', type: 'select', options: tanlov(['ariza', 'taklif', 'shikoyat']) },
    { name: 'status', type: 'select', required: true, defaultValue: 'yangi', options: tanlov(['yangi', 'jarayonda', 'kengashda', 'yopildi']), index: true },
    { name: 'unread', type: 'number', defaultValue: 0 },
    { name: 'lastText', type: 'text' },
    { name: 'lastDir', type: 'text' },
    { name: 'lastAt', type: 'date', index: true },
    { name: 'result', type: 'textarea' }, // yetakchi murojaatni yopganda yozgan natija: Kengash ham ko‘radi
    { name: 'appeal', type: 'relationship', relationTo: 'appeals' }, // Kengashga uzatilgan murojaat
    { name: 'key', type: 'text', unique: true }, // bitta yetakchi va bitta a’zo — bitta yozishma
  ],
}

export const LeaderMessages: CollectionConfig = {
  slug: 'leader-messages',
  admin: { hidden: true },
  access: yopiq,
  fields: [
    { name: 'thread', type: 'relationship', relationTo: 'leader-threads', required: true, index: true },
    { name: 'dir', type: 'select', required: true, options: tanlov(['azo', 'yetakchi', 'tizim']) },
    { name: 'text', type: 'textarea' },
    { name: 'fileId', type: 'text' },
    { name: 'fileName', type: 'text' },
    { name: 'fileKind', type: 'select', options: tanlov(['rasm', 'fayl', 'ovoz', 'video']) },
    { name: 'failed', type: 'checkbox', defaultValue: false }, // Telegramga yetkazilmadi
    { name: 'key', type: 'text', unique: true }, // Telegramdan kelgan xabar: takror kelsa, ikki marta yozilmaydi
    { name: 'copy', type: 'text', index: true }, // narigi tomonga borgan nusxa “chat:xabar”: unga javob yozilsa, suhbat shu orqali topiladi
  ],
}

/** Yetakchining o‘z a’zolariga e’loni: kuniga uchtagacha */
export const LeaderPosts: CollectionConfig = {
  slug: 'leader-posts',
  admin: { hidden: true },
  access: yopiq,
  fields: [
    { name: 'place', type: 'text', required: true, index: true },
    { name: 'leaderChat', type: 'relationship', relationTo: 'tg-chats', required: true },
    { name: 'leaderName', type: 'text', required: true },
    { name: 'text', type: 'textarea', required: true },
    { name: 'fileId', type: 'text' }, // biriktirilgan rasm, video yoki hujjat: Telegramdagi raqami
    { name: 'fileName', type: 'text' },
    { name: 'fileKind', type: 'select', options: tanlov(['rasm', 'fayl', 'video']) },
    { name: 'status', type: 'select', required: true, defaultValue: 'ketmoqda', options: tanlov(['ketmoqda', 'tugadi']), index: true },
    { name: 'total', type: 'number', defaultValue: 0 },
    { name: 'sent', type: 'number', defaultValue: 0 },
    { name: 'key', type: 'text', unique: true, required: true }, // yetakchi + sana + tartibi
  ],
}

/** O‘zgarishlar jurnali va Kengash tasdig‘ini kutayotgan so‘rovlar */
export const LeaderRequests: CollectionConfig = {
  slug: 'leader-requests',
  admin: { hidden: true },
  access: yopiq,
  fields: [
    { name: 'kind', type: 'select', required: true, options: tanlov(['sahifa', 'biriktirish', 'yetakchi', 'koordinator', 'chiqarish']) },
    { name: 'status', type: 'select', required: true, options: tanlov(['yetakchida', 'kutmoqda', 'bajarildi', 'qabul', 'rad']), index: true },
    { name: 'place', type: 'text', required: true, index: true },
    { name: 'leader', type: 'relationship', relationTo: 'officers', index: true },
    { name: 'target', type: 'relationship', relationTo: 'officers', index: true }, // kimning ma’lumoti o‘zgaradi
    { name: 'targetName', type: 'text' },
    { name: 'egasi', type: 'checkbox', defaultValue: false }, // koordinatorning o‘zi so‘ragan: avval yetakchi hal qiladi (yetakchi/oz-sorov.ts)
    { name: 'data', type: 'json' }, // [{ k, t, eski, yangi }]
    { name: 'photo', type: 'upload', relationTo: 'membership-photos' },
    { name: 'note', type: 'textarea' },
    { name: 'answer', type: 'textarea' },
    { name: 'decidedBy', type: 'text' },
    { name: 'decidedAt', type: 'date' },
  ],
}
