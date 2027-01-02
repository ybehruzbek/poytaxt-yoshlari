'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useSyncExternalStore } from 'react'

import { Icon } from './Icon'

/**
 * “Orqaga” tugmasi qaysi sahifaga qaytaradi: panelda yurilgan yo‘l. Ro‘yxat va undan ochilgan yozuv (`?id=`) — ikki alohida qadam: yozuvdan avval
 * ro‘yxatga qaytiladi. Navbatdagi yozuvga o‘tish va saralash esa alohida qadam emas: o‘nta ariza ko‘rilgandan keyin ham bir bosishda ro‘yxat ochiladi.
 */
const KALIT = 'bq-iz'
const SKROL = 'bq-skrol'
const CHEK = 20
type Qadam = { yol: string; url: string }
const tinglovchi = new Set<() => void>()
const oqi = (): Qadam[] => {
  try {
    const x: unknown = JSON.parse(sessionStorage.getItem(KALIT) ?? '[]')
    return Array.isArray(x) ? x.filter((q): q is Qadam => typeof q?.yol === 'string' && typeof q?.url === 'string' && q.url.startsWith('/boshqaruv')) : []
  } catch {
    return []
  }
}
const YOZUV = '#yozuv'
/** Qadam kaliti: ro‘yxat va unda ochilgan yozuv farqlanadi */
export const qadam = (yol: string, q: string): Qadam => ({ yol: new URLSearchParams(q).get('id') ? yol + YOZUV : yol, url: q ? `${yol}?${q}` : yol })
/** Yozuv qaysi ro‘yxatniki ekani: saralash saqlanadi, faqat ochilgan yozuv olib tashlanadi */
export const royxati = (yol: string, q: string) => {
  const p = new URLSearchParams(q)
  p.delete('id')
  return p.size ? `${yol}?${p}` : yol
}

/** Yangi izni hisoblaydi: o‘sha qadam — manzili yangilanadi, oldingi qadamga qaytilsa — oxirgisi olib tashlanadi */
export function izQosh(iz: Qadam[], x: Qadam): Qadam[] {
  const oxirgi = iz[iz.length - 1]
  if (oxirgi?.yol === x.yol) return [...iz.slice(0, -1), x]
  if (iz[iz.length - 2]?.yol === x.yol) return [...iz.slice(0, -2), x]
  // yozuvdan o‘z ro‘yxatiga chiqildi (navbat tugadi): “Orqaga” yopilgan yozuvni qayta ochmasin
  if (oxirgi?.yol === x.yol + YOZUV) return [...iz.slice(0, -1), x]
  return [...iz, x].slice(-CHEK)
}

/** Keng ekranda ish maydoni, telefonda butun sahifa aylanadi */
const maydon = () => {
  const m = document.querySelector<HTMLElement>('.main')
  return m && getComputedStyle(m).overflowY !== 'visible' ? m : document.scrollingElement
}
const skrollar = (): Record<string, number> => {
  try {
    return JSON.parse(sessionStorage.getItem(SKROL) ?? '{}') ?? {}
  } catch {
    return {}
  }
}
let qaytish = '' // “Orqaga” bosilganda ochiladigan manzil: ro‘yxat avvalgi joyidan davom etadi

/** Panel karkasida bir marta turadi: yurilgan yo‘lni va har sahifada qayergacha tushilganini yozib boradi */
export function IzYozuvchi() {
  const yol = usePathname()
  const q = useSearchParams().toString()
  useEffect(() => {
    const x = qadam(yol, q)
    try {
      sessionStorage.setItem(KALIT, JSON.stringify(izQosh(oqi(), x)))
    } catch {}
    tinglovchi.forEach((f) => f())

    // havola bosilganda, sahifa almashishidan oldin, hozirgi joy eslab qolinadi
    const esla = (e: MouseEvent) => {
      if (!(e.target as Element).closest?.('a')) return
      try {
        sessionStorage.setItem(SKROL, JSON.stringify(Object.fromEntries([...Object.entries(skrollar()).filter(([k]) => k !== x.url), [x.url, maydon()?.scrollTop ?? 0]].slice(-CHEK))))
      } catch {}
    }
    document.addEventListener('click', esla, true)
    let t: ReturnType<typeof setTimeout> | undefined
    if (qaytish === x.url) {
      const top = skrollar()[x.url] ?? 0
      // ro‘yxat to‘liq chizilguncha bir necha marta urinadi
      const qoy = (n: number) => {
        const m = maydon()
        if (m) m.scrollTop = top
        if (n > 0 && m && Math.abs(m.scrollTop - top) > 2) t = setTimeout(() => qoy(n - 1), 60)
      }
      if (top) t = setTimeout(() => qoy(10), 0)
    }
    qaytish = ''
    return () => {
      document.removeEventListener('click', esla, true)
      clearTimeout(t)
    }
  }, [yol, q])
  return null
}

const ulan = (f: () => void) => {
  tinglovchi.add(f)
  return () => void tinglovchi.delete(f)
}

/** Havola bo‘lgani uchun saqlanmagan matn ogohlantirishi (Saqlanmagan.tsx) va yangi varaqda ochish o‘zidan o‘zi ishlaydi */
export function Orqaga({ yuqori = '/boshqaruv' }: { /** to‘g‘ridan to‘g‘ri havola bilan kirilganda qaytadigan joy */ yuqori?: string }) {
  const yol = usePathname()
  const q = useSearchParams().toString()
  const x = qadam(yol, q)
  const oldingi = useSyncExternalStore(
    ulan,
    () => {
      // iz hali yozilmagan birinchi lahzada ham to‘g‘ri chiqishi uchun hozirgi qadam hisobga qo‘shib ko‘riladi
      const iz = izQosh(oqi(), x)
      return iz[iz.length - 2]?.url ?? ''
    },
    () => '',
  )
  if (yol === '/boshqaruv') return null
  const href = oldingi || (x.yol.endsWith(YOZUV) ? royxati(yol, q) : yuqori)
  return (
    <Link className="orqaga" href={href} onClick={() => void (qaytish = href)}>
      <Icon name="chev" size={18} />
      <span>Orqaga</span>
    </Link>
  )
}
