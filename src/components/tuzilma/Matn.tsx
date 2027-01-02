const HAVOLA = /(https?:\/\/[^\s,]+|(?<![\w.])@[a-zA-Z]\w{4,31})/g

/** Havola matnda qisqa va tushunarli ko‘rinadi: t.me/nomi → @nomi, yopiq guruh → “Telegram guruhi” */
export function havolaNomi(x: string): { href: string; nom: string } | null {
  if (x.startsWith('@')) return { href: `https://t.me/${x.slice(1)}`, nom: x }
  let u: URL
  try {
    u = new URL(x)
  } catch {
    return null
  }
  const uy = u.hostname.replace(/^www\./, '')
  if (uy === 't.me' || uy === 'telegram.me') {
    const n = u.pathname.split('/')[1] ?? ''
    return { href: u.href, nom: /^[a-zA-Z]\w{4,31}$/.test(n) && n !== 'joinchat' ? `@${n}` : 'Telegram guruhi' }
  }
  return { href: u.href, nom: uy === 'instagram.com' ? 'Instagram sahifasi' : uy }
}

/** Rahbar yozgan matn: ichidagi havolalar bosiladigan bo‘ladi, uzun manzil ochiq ko‘rinmaydi */
export const Matn = ({ m }: { m: string }) =>
  m.split(HAVOLA).map((x, i) => {
    const h = i % 2 ? havolaNomi(x) : null
    return h ? <a key={i} href={h.href} target="_blank" rel="noopener noreferrer nofollow">{h.nom}</a> : x
  })
