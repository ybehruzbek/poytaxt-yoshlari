import type { CollectionConfig, GlobalConfig } from 'payload'

const yopiq = { read: () => false, create: () => false, update: () => false, delete: () => false }

/**
 * Faol va undan yuqori bosqich a’zolarining anketasi. MAXFIY: Payload API orqali hech kimga ochiq emas, faqat server kodi
 * (lib/anketa/baza.ts). Hujjat, JSHSHIR, millat, yaqinlari va ota-ona roziligi shifrlangan holda turadi.
 */
export const Anketalar: CollectionConfig = {
  slug: 'anketalar',
  labels: { singular: 'Anketa', plural: 'Anketalar' },
  admin: { hidden: true },
  access: yopiq,
  fields: [
    { name: 'member', type: 'relationship', relationTo: 'memberships', required: true, unique: true },
    { name: 'daraja', type: 'text', required: true }, // qaysi bosqich uchun to‘ldiriladi
    { name: 'ochiq', type: 'json' }, // ko‘nikma, ta’lim, manzil: iqtidorlar bazasi shundan qidiradi
    { name: 'maxfiy', type: 'textarea' }, // shifrlangan JSON
    { name: 'qoralama', type: 'textarea' }, // hali yuborilmagan javoblar, shifrlangan JSON
    { name: 'otaRozilik', type: 'textarea' }, // 18 yoshga to‘lmaganlar: imzolangan rozilik surati, shifrlangan
    { name: 'rozilik', type: 'text' }, // rozilik matnining versiyasi
    { name: 'toliqAt', type: 'date', index: true }, // oxirgi marta to‘liq yuborilgan vaqt; bo‘sh — hali yuborilmagan
    { name: 'sorovAt', type: 'date' }, // to‘ldirish yoki yangilash so‘ralgan vaqt
  ],
}

/** Anketa yig‘ish yoqilganmi: rozilik matni tasdiqlanmaguncha o‘chiq turadi, bosqich avvalgidek darhol beriladi */
export const AnketaSozlama: GlobalConfig = {
  slug: 'anketa-sozlama',
  admin: { hidden: true },
  access: { read: () => false, update: () => false },
  fields: [{ name: 'yoqilgan', type: 'checkbox', defaultValue: false }],
}
