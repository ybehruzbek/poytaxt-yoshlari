import { cookies } from 'next/headers'

import { KirishKartasi } from '@/components/boshqaruv/KirishKartasi'
import { Sessiya } from '@/components/boshqaruv/Sessiya'
import { Shell } from '@/components/boshqaruv/Shell'
import { getUser, qolganVaqt, telegramSessiya } from '@/lib/boshqaruv/auth'
import { getCounts } from '@/lib/boshqaruv/counts'
import { COLLAPSE_COOKIE, menuFor, pinnedFor, ROLE_LABEL } from '@/lib/boshqaruv/menu'

export const dynamic = 'force-dynamic'

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.replace(/^[^\p{L}]+/u, '')[0] ?? '')
    .join('')
    .toLocaleUpperCase('uz')

/** Kirgan xodim uçun karkas: rolga mos menyu va javob kutayotgan xabarlar soni */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser()
  // guruhdagi havola yoki xatcho‘p ochilganda manzil yo‘qolmaydi: shu yerda kiriladi va so‘ralgan bo‘lim ochiladi
  if (!user) return <KirishKartasi joyida />
  const [counts, jar, qoldi, botda] = await Promise.all([getCounts(user.role), cookies(), qolganVaqt(), telegramSessiya()])
  return (
    <Shell
      initialCollapsed={jar.get(COLLAPSE_COOKIE)?.value === '1'}
      menu={menuFor(user.role)}
      pinned={pinnedFor(user.role)}
      counts={counts}
      user={{ name: user.name, initials: initials(user.name), role: ROLE_LABEL[user.role] ?? user.role }}
    >
      {children}
      <Sessiya qoldi={qoldi} email={user.email} botda={botda} />
    </Shell>
  )
}
