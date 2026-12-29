import sharp from 'sharp'

const EN = 480
const BOY = 640
const RADIUS = 6

/** Bo‘yindan pastga kengayib boradigan o‘rta qism: bu yer doim odamniki */
const kokrak = (i: number) => {
  const y = i / EN / BOY
  return y > 0.58 && Math.abs((i % EN) / EN - 0.5) < Math.min(0.2, 0.03 + (y - 0.58) * 1.1)
}

/** Belgilangan nuqtalarni har tomonga `r` nuqtaga kengaytiradi (kvadrat, ikki o‘tishda) */
function kengaytir(m: Uint8Array, r: number): Uint8Array {
  const a = new Uint8Array(m.length)
  const b = new Uint8Array(m.length)
  for (let y = 0; y < BOY; y++)
    for (let x = 0, oxirgi = -1e4; x < EN + r; x++) {
      if (x < EN && m[y * EN + x]) oxirgi = x
      if (x >= r && x - r >= 0 && oxirgi >= x - 2 * r) a[y * EN + x - r] = 1
    }
  for (let x = 0; x < EN; x++)
    for (let y = 0, oxirgi = -1e4; y < BOY + r; y++) {
      if (y < BOY && a[y * EN + x]) oxirgi = y
      if (y >= r && oxirgi >= y - 2 * r) b[(y - r) * EN + x] = 1
    }
  return b
}

/**
 * Bir xil fonli 3×4 suratning fonini shaffof qiladi (oq, ko‘k, kulrang — rangi muhim emas). Fon tepa va yon chetlardan boshlab
 * topiladi, shuning uchun oq ko‘ylak o‘chib ketmaydi. Yuz va kiyim ranglariga tegilmaydi. Foni bir xil bo‘lmasa — null: surat asl holida ko‘rsatiladi.
 */
export async function fonsiz(kirish: Buffer | string): Promise<Buffer | null> {
  const d = await sharp(kirish).rotate().flatten({ background: '#fff' }).resize(EN, BOY, { fit: 'cover', position: 'top' }).removeAlpha().raw().toBuffer()
  // fon rangi: tepa qator va yon chetlarning yuqori yarmidagi o‘rta (mediana) rang
  const chet: number[] = []
  for (let x = 0; x < EN; x += 2) chet.push(2 * EN + x)
  for (let y = 0; y < BOY * 0.45; y += 2) chet.push(y * EN + 2, y * EN + EN - 3)
  const f = [0, 1, 2].map((k) => chet.map((i) => d[i * 3 + k]).sort((a, b) => a - b)[chet.length >> 1])
  const farq = (i: number) => Math.hypot(d[i * 3] - f[0], d[i * 3 + 1] - f[1], d[i * 3 + 2] - f[2])
  if (chet.filter((i) => farq(i) < 40).length < chet.length * 0.82) return null

  // fonga o‘xshash nuqtalar; ko‘krak qismi hisobga olinmaydi (oq ko‘ylak fonga qo‘shilib ketmaydi)
  const nomzod = new Uint8Array(EN * BOY)
  for (let i = 0; i < nomzod.length; i++) if (farq(i) < 34 && !kokrak(i)) nomzod[i] = 1
  // fon faqat keng joylardan tarqaladi: yoqa va yeng chetidagi tor oraliqdan ichkariga o‘tmaydi
  const keng = kengaytir(nomzod.map((x) => 1 - x), RADIUS).map((x) => 1 - x)
  const fon = new Uint8Array(EN * BOY)
  const navbat: number[] = []
  const qosh = (i: number) => {
    if (!fon[i] && keng[i]) {
      fon[i] = 1
      navbat.push(i)
    }
  }
  for (let x = 0; x < EN; x++) qosh(x)
  for (let y = 0; y < BOY * 0.72; y++) {
    qosh(y * EN)
    qosh(y * EN + EN - 1)
  }
  while (navbat.length) {
    const i = navbat.pop()!
    const x = i % EN
    if (x > 0) qosh(i - 1)
    if (x < EN - 1) qosh(i + 1)
    if (i >= EN) qosh(i - EN)
    if (i < EN * (BOY - 1)) qosh(i + EN)
  }
  // toraytirilgan chet qaytariladi
  for (const [i, x] of kengaytir(fon, RADIUS + 1).entries()) if (x && nomzod[i]) fon[i] = 1
  const ulush = fon.reduce((a, b) => a + b, 0) / fon.length
  if (ulush < 0.08 || ulush > 0.8) return null

  // chet (soch tolalari): fonga yaqin 3 nuqta ichida shaffoflik rang farqidan olinadi va fon rangi ayirib tashlanadi
  const chiq = Buffer.alloc(EN * BOY * 4)
  let yaqin = fon
  const masofa = new Uint8Array(EN * BOY)
  for (let q = 1; q <= 3; q++) {
    const n = Uint8Array.from(yaqin)
    for (let i = 0; i < n.length; i++) {
      if (yaqin[i]) continue
      const x = i % EN
      if ((x > 0 && yaqin[i - 1]) || (x < EN - 1 && yaqin[i + 1]) || yaqin[i - EN] || yaqin[i + EN]) {
        n[i] = 1
        masofa[i] = q
      }
    }
    yaqin = n
  }
  for (let i = 0; i < fon.length; i++) {
    const a = fon[i] ? 0 : masofa[i] ? Math.min(1, Math.max(0, (farq(i) - 18) / 120)) : 1
    for (let k = 0; k < 3; k++) chiq[i * 4 + k] = a > 0 ? Math.min(255, Math.max(0, Math.round((d[i * 3 + k] - (1 - a) * f[k]) / a))) : 0
    chiq[i * 4 + 3] = Math.round(a * 255)
  }
  return sharp(chiq, { raw: { width: EN, height: BOY, channels: 4 } }).webp({ quality: 84, alphaQuality: 90 }).toBuffer()
}
