import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'

/**
 * Yetakchi kabinetining paroli administratorga ko‘rinishi uchun qaytariladigan shaklda, lekin shifrlangan holda saqlanadi
 * (AES-256-GCM): baza yoki zaxira nusxaning o‘zidan o‘qib bo‘lmaydi. Kalit PAYLOAD_SECRET’dan olinadi — u almashtirilsa,
 * parollar ko‘rinmaydi (kirish ishlayveradi). `bog` shifrni bitta yozuvga bog‘laydi: boshqa yozuvga ko‘chirib bo‘lmaydi.
 */
const kalit = () => {
  const s = process.env.PAYLOAD_SECRET
  if (!s) throw new Error('PAYLOAD_SECRET yo‘q')
  return Buffer.from(hkdfSync('sha256', s, 'yoshkent', 'kabinet-parol-v1', 32))
}

export function shifrla(matn: string, bog: string): string {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', kalit(), iv).setAAD(Buffer.from(bog))
  const t = Buffer.concat([c.update(matn, 'utf8'), c.final()])
  return `v1.${Buffer.concat([iv, c.getAuthTag(), t]).toString('base64url')}`
}

export function och(s: string | null | undefined, bog: string): string | null {
  if (!s?.startsWith('v1.')) return null
  try {
    const b = Buffer.from(s.slice(3), 'base64url')
    const d = createDecipheriv('aes-256-gcm', kalit(), b.subarray(0, 12)).setAAD(Buffer.from(bog))
    d.setAuthTag(b.subarray(12, 28))
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8')
  } catch {
    return null
  }
}
