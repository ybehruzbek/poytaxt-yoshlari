import type { Access, CollectionConfig } from 'payload'
import { murojaatYashirin } from '@/admin/access'
import { G } from '@/admin/groups'
import { faylOchir, maxfiySarlavha } from '@/lib/fayl-egasiz'
import { DARAJALAR, FUQAROLIK } from '@/lib/guvohnoma/daraja'
import { BAND, JINS } from '@/lib/shaxs'

/** Aʼzolik arizalarini faqat admin va operator köradi / özgartiradi */
const admin: Access = ({ req: { user } }) => user?.role === 'admin'

/**
 * A’zolikka ariza beruvchilarning 3×4 suratlari — MAXFIY: faqat admin va operator ko‘radi, a’zo o‘z guvohnomasida
 * (shaxsiy havola orqali) ko‘radi. Saqlashdan oldin qirqiladi va EXIF (joylashuv) tozalanadi: actions/membership.ts.
 */
export const MembershipPhotos: CollectionConfig = {
  slug: 'membership-photos',
  labels: { singular: 'A’zo surati', plural: 'A’zolar suratlari' },
  admin: { group: G.murojaatlar, hidden: true },
  access: {
    // faqat bitta faylni ochish: ro‘yxatni to‘liq ko‘chirib bo‘lmaydi
    read: ({ req }) => (req.user?.role === 'admin' || req.user?.role === 'operator') && !!req.pathname?.includes('/file/'),
    create: () => false, // faqat server action orqali (overrideAccess)
    update: () => false,
    delete: ({ req: { user } }) => user?.role === 'admin',
  },
  // rasmning qisqa izi: bitta surat bilan ikkinchi guvohnoma olinmasin (lib/guvohnoma/surat-izi.ts)
  fields: [
    { name: 'iz', type: 'text', admin: { hidden: true } },
    { name: 'korildi', type: 'date', index: true, admin: { hidden: true } }, // Kengash tekshirgan vaqti: bo‘sh bo‘lsa, “Suratlarni tekshirish” navbatida turadi
  ],
  upload: { staticDir: 'private-uploads/azo-suratlari', mimeTypes: ['image/jpeg'], modifyResponseHeaders: maxfiySarlavha },
}

/** Guvohnoma raqamlari hisoblagichi (yil bo‘yicha); faqat lib/guvohnoma/raqam.ts oshiradi */
export const CertCounters: CollectionConfig = {
  slug: 'cert-counters',
  admin: { hidden: true },
  access: { read: () => false, create: () => false, update: () => false, delete: () => false },
  fields: [
    { name: 'year', type: 'number', required: true, unique: true },
    { name: 'last', type: 'number', required: true },
  ],
}

/**
 * Saytdagi “Aʼzo böliş” şakli orqali kelgan aʼzolik arizalari (Ustav, 4.1-band).
 * Kengaş arizani öqiş / iş joyidagi boşlanğiç taşkilotga yuboradi; qarorni boşlanğiç taşkilot qabul qiladi (4.4–4.5).
 */
export const Memberships: CollectionConfig = {
  slug: 'memberships',
  labels: { singular: 'A’zolik arizasi', plural: 'A’zolik arizalari' },
  admin: {
    group: G.murojaatlar,
    hidden: murojaatYashirin,
    useAsTitle: 'name',
    defaultColumns: ['name', 'place', 'status', 'createdAt'],
  },
  defaultSort: '-createdAt',
  access: {
    read: admin, // ro‘yxatni to‘liq ko‘chirish faqat administratorga; operator panel orqali ko‘radi
    create: () => false, // faqat server action orqali (overrideAccess)
    update: () => false, // holat, guvohnoma va izohni faqat panel amallari o‘zgartiradi (lib/boshqaruv)
    delete: ({ req: { user } }) => user?.role === 'admin',
  },
  hooks: {
    afterDelete: [
      faylOchir('membership-photos', 'photo'),
    ],
    // a’zo o‘chirilsa, yoshlar yetakchisi bilan yozishmasi va murojaatlari ham o‘chadi (bog‘lanish uzilishidan oldin)
    beforeDelete: [({ req, id }) => req.payload.delete({ collection: 'anketalar', where: { member: { equals: id } }, req, overrideAccess: true }).then(() => undefined), ({ req, id }) => req.payload.delete({ collection: 'leader-threads', where: { member: { equals: id } }, req, overrideAccess: true }).then(() => undefined)],
  },
  fields: [
    {
      name: 'status',
      label: 'Holati',
      type: 'select',
      required: true,
      defaultValue: 'yangi',
      options: [
        { label: 'Yangi', value: 'yangi' },
        { label: 'Takroriy (30 kun ichida shu raqamdan)', value: 'takror' },
        { label: 'Tekshirish kerak (avval guvohnoma olgan bo‘lishi mumkin)', value: 'tekshir' },
        { label: 'Boshlang‘ich tashkilotga yuborildi', value: 'yuborildi' },
        { label: 'Qabul qilindi', value: 'qabul' },
        { label: 'Rad etildi', value: 'rad' },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'name', label: 'Familiya, ism, otasining ismi', type: 'text', required: true },
        { name: 'birthYear', label: 'Tug‘ilgan yili', type: 'number', required: true },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'phone', label: 'Telefon', type: 'text', required: true },
        { name: 'email', label: 'Elektron pochta', type: 'email' },
      ],
    },
    { name: 'place', label: 'O‘qish yoki ish joyi', type: 'text', required: true, index: true },
    { type: 'row', fields: [
      { name: 'gender', label: 'Jinsi', type: 'select', index: true, options: JINS.map((x) => ({ label: x.t, value: x.v })) },
      { name: 'band', label: 'O‘qishi yoki ishi', type: 'select', index: true, options: BAND.map((x) => ({ label: x.t, value: x.v })) },
      { name: 'region', label: 'Hudud', type: 'text' },
    ] },
    { name: 'checkReason', label: 'Nega tekshirish kerak', type: 'text', admin: { readOnly: true } },
    { name: 'dupOf', label: 'O‘xshash a’zo', type: 'relationship', relationTo: 'memberships', admin: { readOnly: true } },
    { name: 'tgChat', label: 'Telegram', type: 'relationship', relationTo: 'tg-chats', index: true, admin: { readOnly: true } },
    { name: 'note', label: 'Ichki izoh (faqat xodimlar uchun)', type: 'textarea' },
    {
      type: 'collapsible',
      label: 'Guvohnoma',
      admin: { description: 'Guvohnoma ariza yuborilganda avtomatik shakllanadi. Bosqich va bekor qilish boshqaruv panelidan o‘zgartiriladi.' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'lastName', label: 'Familiyasi', type: 'text' },
            { name: 'firstName', label: 'Ismi', type: 'text' },
            { name: 'patronymic', label: 'Otasining ismi', type: 'text' },
          ],
        },
        {
          type: 'row',
          fields: [
            // “YYYY-MM-DD” satri: vaqt mintaqasi sababli kun siljimasin
            { name: 'birthDate', label: 'Tug‘ilgan sanasi', type: 'text', maxLength: 10 },
            { name: 'birthRegion', label: 'Tug‘ilgan viloyati', type: 'text' },
            { name: 'birthDistrict', label: 'Tug‘ilgan tumani yoki shahri', type: 'text' },
            { name: 'citizenship', label: 'Fuqaroligi', type: 'select', options: FUQAROLIK.map((f) => ({ label: f.t, value: f.v })) },
            { name: 'photo', label: 'Surat', type: 'upload', relationTo: 'membership-photos' },
          ],
        },
        { name: 'level', label: 'A’zolik bosqichi', type: 'select', defaultValue: 'azo', access: { update: ({ req: { user } }) => user?.role === 'admin' }, options: DARAJALAR.map((d) => ({ label: d.t, value: d.v })) },
        // hozirgi bosqich berilgan vaqt va Kengash ochgan keyingi bosqich arizasi (lib/guvohnoma/bosqich-ruxsat.ts). Faqat server kodi yozadi
        { name: 'levelAt', type: 'date', access: { update: () => false }, admin: { hidden: true } },
        { name: 'levelAllow', type: 'text', access: { update: () => false }, admin: { hidden: true } },
        { name: 'levelAllowAt', type: 'date', access: { update: () => false }, admin: { hidden: true } },
        { name: 'levelAllowBy', type: 'text', access: { update: () => false }, admin: { hidden: true } },
        {
          type: 'row',
          fields: [
            { name: 'certNo', label: 'Guvohnoma raqami', type: 'text', unique: true, admin: { readOnly: true } },
            { name: 'certIssuedAt', label: 'Berilgan sana', type: 'text', admin: { readOnly: true } },
            { name: 'certValidUntil', label: 'Amal qilish muddati', type: 'text', admin: { readOnly: true } },
            { name: 'certRevokedAt', label: 'Bekor qilingan vaqti', type: 'date', admin: { readOnly: true } },
          ],
        },
        // xato ma’lumot sababli bekor qilingan: egasi arizani qayta to‘ldirib, yangisini darhol oladi
        { name: 'certReissue', type: 'checkbox', defaultValue: false, admin: { hidden: true } },
        // a’zoning shaxsiy sahifasi kaliti va QR koddagi tekshiruv kodi
        { name: 'certToken', type: 'text', unique: true, admin: { hidden: true } },
        { name: 'certCode', type: 'text', unique: true, admin: { hidden: true } },
      ],
    },
  ],
  timestamps: true,
}
