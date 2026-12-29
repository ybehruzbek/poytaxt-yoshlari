import { randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto'

/** Yetakchi kabinetining paroli: tizim o‘zi yaratadi, bazada faqat scrypt xeshi saqlanadi */
// 10 ta belgi: “k7mqa-4xzn2”. Adashtiradigan 0, o, 1, l, i ishlatilmaydi
const HARF = 'abcdefghjkmnpqrstuvwxyz23456789'
export const yangiParol = () => {
  const n = Array.from({ length: 10 }, () => HARF[randomInt(HARF.length)]).join('')
  return `${n.slice(0, 5)}-${n.slice(5)}`
}

const hisob = (p: string, tuz: Buffer) => new Promise<Buffer>((ha, yoq) => scrypt(p, tuz, 32, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? yoq(e) : ha(k))))
// chiziqcha, bo‘shliq va katta-kichik harf farqi hisobga olinmaydi: telefonda ko‘chirib yozish oson bo‘lsin
const tekis = (p: string) => p.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

export async function parolXesh(p: string): Promise<string> {
  const tuz = randomBytes(16)
  return `s1.${tuz.toString('base64url')}.${(await hisob(tekis(p), tuz)).toString('base64url')}`
}

const BOSH = Buffer.alloc(32)
/** Hisob topilmaganda ham bir xil vaqt sarflanadi: login bor-yo‘qligi javob vaqtidan bilinmaydi */
export async function parolTogri(p: string, xesh: string | null | undefined): Promise<boolean> {
  const x = /^s1\.([\w-]{22})\.([\w-]{43})$/.exec(xesh ?? '')
  const k = await hisob(tekis(p), x ? Buffer.from(x[1], 'base64url') : BOSH.subarray(0, 16))
  return timingSafeEqual(k, x ? Buffer.from(x[2], 'base64url') : BOSH) && !!x
}

/** Yetakchi o‘zi qo‘yadigan parol: xato matni yoki null */
export function parolXatosi(p: string, taqiq: string[] = []): string | null {
  const t = tekis(p)
  if (p.length > 40) return 'Parol 40 belgidan oshmasin.'
  if (t.length < 8) return 'Parolda kamida 8 ta harf yoki raqam bo‘lsin.'
  if (new Set(t).size < 4 || '01234567890123456789'.includes(t) || '98765432109876543210'.includes(t) || /^(qwerty|parol|password)/.test(t)) return 'Bu parolni topish oson. Boshqasini tanlang.'
  // 12052005 yoki 20050512: tug‘ilgan sanani tanishlar biladi
  const sana = (k: string, o: string, y: string) => +k >= 1 && +k <= 31 && +o >= 1 && +o <= 12 && +y >= 1940 && +y <= 2030
  if (/^\d{8}$/.test(t) && (sana(t.slice(0, 2), t.slice(2, 4), t.slice(4)) || sana(t.slice(6), t.slice(4, 6), t.slice(0, 4)))) return 'Tug‘ilgan sana parol bo‘la olmaydi: uni boshqalar ham biladi.'
  if (taqiq.some((x) => x && tekis(x).includes(t))) return 'Login yoki telefon raqami parol bo‘la olmaydi.'
  return null
}
