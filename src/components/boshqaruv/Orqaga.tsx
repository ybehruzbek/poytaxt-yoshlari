'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useSyncExternalStore } from 'react'

import { Icon } from './Icon'

/**
 * “Orqaga” tugmasi qaysi sahifaga qaytaradi: panelda yurilgan yo‘l. Bitta sahifa ichida navbatdagi arizaga o‘tish yoki saralash alohida qadam
 * hisoblanmaydi, shuning uchun o‘nta ariza ko‘rib chiqilgandan keyin ham bir bosishda kelgan sahifasiga qaytadi.
 */
const KALIT = 'bq-iz'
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
/** Yangi izni hisoblaydi: o‘sha sahifa — manzili yangilanadi, oldingi sahifaga qaytilsa — oxirgi qadam olib tashlanadi */
export function izQosh(iz: Qadam[], yol: string, url: string): Qadam[] {
  const oxirgi = iz[iz.length - 1]
  if (oxirgi?.yol === yol) return [...iz.slice(0, -1), { yol, url }]
  if (iz[iz.length - 2]?.yol === yol) return [...iz.slice(0, -2), { yol, url }]
  return [...iz, { yol, url }].slice(-CHEK)
}

/** Panel karkasida bir marta turadi va yurilgan yo‘lni yozib boradi */
export function IzYozuvchi() {
  const yol = usePathname()
  const q = useSearchParams().toString()
  useEffect(() => {
    try {
      sessionStorage.setItem(KALIT, JSON.stringify(izQosh(oqi(), yol, q ? `${yol}?${q}` : yol)))
    } catch {}
    tinglovchi.forEach((f) => f())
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
  const oldingi = useSyncExternalStore(
    ulan,
    () => {
      const iz = oqi()
      // iz hali yozilmagan birinchi lahzada oxirgi qadam — biz kelgan sahifa
      return (iz[iz.length - 1]?.yol === yol ? iz[iz.length - 2] : iz[iz.length - 1])?.url ?? ''
    },
    () => '',
  )
  if (yol === '/boshqaruv') return null
  return (
    <Link className="orqaga" href={oldingi || yuqori}>
      <Icon name="chev" size={18} />
      <span>Orqaga</span>
    </Link>
  )
}
