/**
 * Uzun yozuvni berilgan joyga sig‘dirish: harflarning haqiqiy eni shrift faylidan o‘qiladi, satrlar oldindan bo‘linadi.
 * Taxminiy “belgilar soni” yetmaydi: satr bittaga ko‘paysa, yozuv pastdagi maydonning ustiga chiqib qoladi.
 */
export type Olchov = (matn: string) => number

/** TTF fayldan o‘lchovchi: 1 birlik harf o‘lchamidagi matn eni (cmap 4-tur va hmtx jadvallari) */
export function olchovchi(f: Buffer): Olchov {
  const jadval: Record<string, number> = {}
  for (let i = 0; i < f.readUInt16BE(4); i++) jadval[f.toString('latin1', 12 + i * 16, 16 + i * 16)] = f.readUInt32BE(20 + i * 16)
  const birlik = f.readUInt16BE(jadval['head'] + 18)
  const enlar = f.readUInt16BE(jadval['hhea'] + 34)
  const cmap = jadval['cmap']
  let t = -1
  for (let i = 0; i < f.readUInt16BE(cmap + 2); i++) {
    const o = cmap + f.readUInt32BE(cmap + 8 + i * 8)
    if (f.readUInt16BE(o) === 4) t = o
  }
  if (t < 0) throw new Error('Shriftda kerakli belgilar jadvali yo‘q')
  const n = f.readUInt16BE(t + 6) / 2
  const glif = (c: number) => {
    for (let i = 0; i < n; i++) {
      if (c > f.readUInt16BE(t + 14 + i * 2)) continue
      const bosh = f.readUInt16BE(t + 16 + n * 2 + i * 2)
      if (c < bosh) return 0
      const farq = f.readUInt16BE(t + 16 + n * 4 + i * 2)
      const joy = t + 16 + n * 6 + i * 2
      const r = f.readUInt16BE(joy)
      if (!r) return (c + farq) & 0xffff
      const g = f.readUInt16BE(joy + r + (c - bosh) * 2)
      return g ? (g + farq) & 0xffff : 0
    }
    return 0
  }
  const xotira = new Map<number, number>()
  const en = (c: number) => {
    let w = xotira.get(c)
    if (w === undefined) xotira.set(c, (w = f.readUInt16BE(jadval['hmtx'] + Math.min(glif(c), enlar - 1) * 4) / birlik))
    return w
  }
  return (matn) => [...matn].reduce((s, b) => s + en(b.codePointAt(0)!), 0)
}

/** So‘zlar bo‘yicha satrlarga bo‘ladi; bitta so‘z ham sig‘masa — null */
export function satrlarga(matn: string, olchov: Olchov, fs: number, eni: number): string[] | null {
  const satr: string[] = []
  for (const soz of matn.split(' ').filter(Boolean)) {
    if (olchov(soz) * fs > eni) return null
    const davomi = satr.length ? `${satr[satr.length - 1]} ${soz}` : soz
    if (satr.length && olchov(davomi) * fs <= eni) satr[satr.length - 1] = davomi
    else satr.push(soz)
  }
  return satr
}

/** Joyga sig‘adigan eng katta harf o‘lchami va satrlar */
export function sigdirish(matn: string, olchov: Olchov, { eni, boyi, eng, kami, oraliq }: { eni: number; boyi: number; eng: number; kami: number; oraliq: number }): { fs: number; satr: string[] } | null {
  for (let fs = eng; fs >= kami; fs -= 0.5) {
    const satr = satrlarga(matn, olchov, fs, eni)
    if (satr && satr.length * fs * oraliq <= boyi) return { fs, satr }
  }
  return null
}
