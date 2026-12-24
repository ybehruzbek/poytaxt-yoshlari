/**
 * QR kod (ISO/IEC 18004): bayt rejimi, M darajali xato tuzatish, 1–6-versiyalar (106 baytgacha).
 * Tashqi kutubxonasiz: guvohnomaga faqat qisqa havola yoziladi. Tekshiruv — tests/int/guvohnoma.int.spec.ts.
 */
// [umumiy kod so‘zlari, bloklar soni, har blokdagi tuzatish so‘zlari] — M daraja
const M: [number, number, number][] = [[26, 1, 10], [44, 1, 16], [70, 1, 26], [100, 2, 18], [134, 2, 24], [172, 4, 16]]

const EXP = new Uint8Array(512)
const LOG = new Uint8Array(256)
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x
  LOG[x] = i
  x = (x << 1) ^ (x & 128 ? 0x11d : 0)
}
const kop = (a: number, b: number) => (a && b ? EXP[LOG[a] + LOG[b]] : 0)

function tuzatish(data: number[], n: number): number[] {
  let g = [1]
  for (let i = 0; i < n; i++) {
    const y = new Array(g.length + 1).fill(0)
    g.forEach((c, j) => {
      y[j] ^= c
      y[j + 1] ^= kop(c, EXP[i])
    })
    g = y
  }
  const r = [...data, ...new Array(n).fill(0)]
  for (let i = 0; i < data.length; i++) {
    const k = r[i]
    if (k) g.forEach((c, j) => (r[i + j] ^= kop(c, k)))
  }
  return r.slice(data.length)
}

const NIQOB: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
]

function jarima(m: boolean[][]): number {
  const n = m.length
  let p = 0
  let qora = 0
  for (const at of [(a: number, b: number) => m[a][b], (a: number, b: number) => m[b][a]])
    for (let a = 0; a < n; a++) {
      let ket = 1
      for (let b = 1; b <= n; b++) {
        if (b < n && at(a, b) === at(a, b - 1)) ket++
        else {
          if (ket >= 5) p += ket - 2
          ket = 1
        }
      }
      let s = ''
      for (let b = 0; b < n; b++) s += at(a, b) ? '1' : '0'
      for (let i = 0; i + 11 <= n; i++) if (/^(10111010000|00001011101)$/.test(s.slice(i, i + 11))) p += 40
    }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (m[y][x]) qora++
      if (x && y && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x] && m[y][x] === m[y - 1][x - 1]) p += 3
    }
  return p + Math.floor(Math.abs((qora * 100) / (n * n) - 50) / 5) * 10
}

/** Matn → qora/oq kataklar jadvali */
export function qrKod(matn: string): boolean[][] {
  const bayt = [...new TextEncoder().encode(matn)]
  const v = M.findIndex(([jami, b, t]) => bayt.length + 2 <= jami - b * t) + 1
  if (!v) throw new Error('QR kod uchun matn juda uzun')
  const [jami, bloklar, t] = M[v - 1]
  const sigim = jami - bloklar * t

  // ma’lumot: rejim (0100), uzunlik (8 bit), baytlar, yakun, to‘ldiruvchi
  let bit = `0100${bayt.length.toString(2).padStart(8, '0')}${bayt.map((b) => b.toString(2).padStart(8, '0')).join('')}`
  bit += '0'.repeat(Math.min(4, sigim * 8 - bit.length))
  bit += '0'.repeat((8 - (bit.length % 8)) % 8)
  const soz = bit.match(/.{8}/g)!.map((b) => parseInt(b, 2))
  for (let i = 0; soz.length < sigim; i++) soz.push(i % 2 ? 0x11 : 0xec)

  const hajm = sigim / bloklar // 1–6-versiyalarning M darajasida bloklar teng
  const D = Array.from({ length: bloklar }, (_, i) => soz.slice(i * hajm, (i + 1) * hajm))
  const T = D.map((d) => tuzatish(d, t))
  const oqim: number[] = []
  for (let i = 0; i < hajm; i++) for (const d of D) oqim.push(d[i])
  for (let i = 0; i < t; i++) for (const e of T) oqim.push(e[i])

  const n = 17 + 4 * v
  const m: boolean[][] = Array.from({ length: n }, () => new Array(n).fill(false))
  const band: boolean[][] = Array.from({ length: n }, () => new Array(n).fill(false))
  const qoy = (x: number, y: number, q: boolean) => {
    if (x < 0 || y < 0 || x >= n || y >= n) return
    m[y][x] = q
    band[y][x] = true
  }
  for (let i = 0; i < n; i++) {
    qoy(6, i, i % 2 === 0)
    qoy(i, 6, i % 2 === 0)
  }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]])
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const r = Math.max(Math.abs(dx), Math.abs(dy))
        qoy(cx + dx, cy + dy, r !== 2 && r !== 4)
      }
  if (v > 1) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) qoy(n - 7 + dx, n - 7 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)

  const format = (jadval: boolean[][] | null, niqob: number) => {
    let r = niqob // M darajaning belgisi — 00
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537)
    const f = ((niqob << 10) | r) ^ 0x5412
    const b = (i: number) => ((f >> i) & 1) === 1
    const q = (x: number, y: number, c: boolean) => (jadval ? (jadval[y][x] = c) : qoy(x, y, c))
    for (let i = 0; i <= 5; i++) q(8, i, b(i))
    q(8, 7, b(6))
    q(8, 8, b(7))
    q(7, 8, b(8))
    for (let i = 9; i < 15; i++) q(14 - i, 8, b(i))
    for (let i = 0; i < 8; i++) q(n - 1 - i, 8, b(i))
    for (let i = 8; i < 15; i++) q(8, n - 15 + i, b(i))
    q(8, n - 8, true)
  }
  format(null, 0) // joyini band qilish

  let k = 0
  for (let o = n - 1; o >= 1; o -= 2) {
    if (o === 6) o = 5
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 2; j++) {
        const x = o - j
        const y = ((o + 1) & 2) === 0 ? n - 1 - i : i
        if (!band[y][x] && k < oqim.length * 8) {
          m[y][x] = ((oqim[k >> 3] >> (7 - (k & 7))) & 1) === 1
          k++
        }
      }
  }

  let eng: { p: number; j: boolean[][] } | null = null
  NIQOB.forEach((f, i) => {
    const j = m.map((q, y) => q.map((c, x) => (band[y][x] ? c : c !== f(x, y))))
    format(j, i)
    const p = jarima(j)
    if (!eng || p < eng.p) eng = { p, j }
  })
  return eng!.j
}
