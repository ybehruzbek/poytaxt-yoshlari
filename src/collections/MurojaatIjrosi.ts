import type { CollectionConfig, Field } from 'payload'

const yopiq = { read: () => false, create: () => false, update: () => false, delete: () => false }
const tanlov = (l: readonly string[]) => l.map((v) => ({ label: v, value: v }))

/** Murojaatning (appeals) ijro maydonlari: Kengash uni OTT yetakchisiga yo‘naltiradi. Bo‘sh `ijro` — murojaat Kengashning o‘zida */
export const IJRO_MAYDONLARI: Field[] = [
  { name: 'ijro', type: 'select', options: tanlov(['yetakchida', 'natija', 'qabul']), index: true, admin: { hidden: true } },
  { name: 'ijroPlace', type: 'text', index: true, admin: { hidden: true } },
  { name: 'ijroMuddat', type: 'text', admin: { hidden: true } }, // YYYY-MM-DD
  { name: 'ijroAt', type: 'date', admin: { hidden: true } }, // holat oxirgi marta qachon o‘zgargan
  { name: 'ijroNatija', type: 'select', options: tanlov(['hal', 'qisman', 'yoq']), admin: { hidden: true } },
  { name: 'ijroFayl', type: 'checkbox', defaultValue: false, admin: { hidden: true } }, // biriktirilgan fayl yetakchiga ko‘rinadimi
  { name: 'ijroYangi', type: 'number', defaultValue: 0, admin: { hidden: true } }, // yetakchi o‘qimagan qadamlar
]

/**
 * Murojaat ijrosining tarixi: Kengash, yetakchi va murojaatchi o‘rtasidagi har bir qadam. MAXFIY: faqat server kodi (lib/yetakchi/ijro.ts).
 */
export const AppealSteps: CollectionConfig = {
  slug: 'appeal-steps',
  admin: { hidden: true },
  access: yopiq,
  fields: [
    { name: 'appeal', type: 'relationship', relationTo: 'appeals', required: true, index: true },
    { name: 'side', type: 'select', required: true, options: tanlov(['kengash', 'yetakchi', 'murojaatchi']) },
    { name: 'kind', type: 'select', required: true, options: tanlov(['yonaltirildi', 'xabar', 'izoh', 'natija', 'qayta', 'qaytardi', 'olindi', 'qabul']) },
    { name: 'by', type: 'text' },
    { name: 'text', type: 'textarea' },
    { name: 'hujjat', type: 'upload', relationTo: 'appeal-files' }, // natijaga biriktirilgan hujjat
    { name: 'fileId', type: 'text' }, // Telegramdagi fayl
    { name: 'fileName', type: 'text' },
    { name: 'fileKind', type: 'select', options: tanlov(['rasm', 'fayl', 'ovoz', 'video']) },
    { name: 'failed', type: 'checkbox', defaultValue: false },
    { name: 'key', type: 'text', unique: true }, // Telegramdan kelgan xabar takror yozilmaydi
    { name: 'copy', type: 'text', index: true }, // narigi tomondagi nusxa “chat:xabar”: unga javob shu murojaatga tushadi
  ],
}
