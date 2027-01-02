/**
 * Boshqaruv paneli menyusi xodimning ish tartibida: avval navbat, keyin odamlar va tashkilotlar, so‘ng sayt va tizim.
 * `roles` — bandni ko‘radigan rollar; berilmasa, hamma ko‘radi.
 */
import type { IconName } from '@/components/boshqaruv/Icon'

/** Menyu yiğilgani cookie'da saqlanadi: server sahifani darhol şu holatda çizadi (oçilişda “sakraş” yöq) */
export const COLLAPSE_COOKIE = 'bq-collapsed'

export type Role = 'admin' | 'muharrir' | 'operator'
export type CountKey = 'ijro' | 'appeals' | 'memberships' | 'officers' | 'level-requests' | 'volunteers' | 'text-errors' | 'leader-requests' | 'org-materials' | 'org-appeals' | 'student-orgs' | 'bosqich-nomzod' | 'suratlar'

export type MenuLink = { t: string; href: string; eski?: boolean; count?: CountKey; roles?: Role[] }
export type MenuItem = MenuLink & { icon: IconName; sub?: never }
export type MenuFolder = { t: string; icon: IconName; roles?: Role[]; sub: MenuLink[]; href?: never }
export type MenuGroup = { t?: string; roles?: Role[]; items: (MenuItem | MenuFolder)[] }

const KONTENT: Role[] = ['admin', 'muharrir']
const KIRUVCHI: Role[] = ['admin', 'operator']


export const MENU: MenuGroup[] = [
  { items: [{ t: 'Bugungi ishlar', href: '/boshqaruv', icon: 'home' }] },
  {
    t: 'Ish navbati',
    roles: KIRUVCHI,
    items: [
      {
        t: 'Arizalar',
        icon: 'inbox',
        sub: [
          { t: 'Yetakchi arizalari', href: '/boshqaruv/kiruvchi/yetakchilar', count: 'officers' },
          { t: 'A’zolik', href: '/boshqaruv/kiruvchi/azolik', count: 'memberships' },
          { t: 'A’zolik bosqichi', href: '/boshqaruv/kiruvchi/bosqichlar', count: 'level-requests' },
          { t: 'Nomzodlar', href: '/boshqaruv/bosqich-nomzodlari', count: 'bosqich-nomzod', roles: ['admin'] },
          { t: 'Volontyorlik', href: '/boshqaruv/kiruvchi/volontyorlik', count: 'volunteers' },
        ],
      },
      { t: 'Murojaatlar', href: '/boshqaruv/suhbatlar', icon: 'chat', count: 'appeals' },
      { t: 'Murojaatlar ijrosi', href: '/boshqaruv/ijro', icon: 'check', count: 'ijro' },
    ],
  },
  {
    t: 'Odamlar va tashkilotlar',
    roles: KIRUVCHI,
    items: [
      { t: 'Tadbirlar', href: '/boshqaruv/tadbirlar', icon: 'calendar' },
      {
        t: 'Odamlar ro‘yxati',
        icon: 'users',
        sub: [
          { t: 'A’zolar', href: '/boshqaruv/azolar' },
          { t: 'Volontyorlar', href: '/boshqaruv/volontyorlar' },
          { t: 'Yoshlar yetakchilari', href: '/boshqaruv/yetakchilar' },
          { t: 'Koordinatorlar', href: '/boshqaruv/koordinatorlar' },
        ],
      },
      { t: 'Suratlar', href: '/boshqaruv/suratlar', icon: 'image', count: 'suratlar' },
      { t: 'Iqtidorlar bazasi', href: '/boshqaruv/iqtidorlar', icon: 'star' },
      { t: 'Tashkilotlar', href: '/boshqaruv/tashkilotlar', icon: 'folder' },
      { t: 'Tuzilmalar', href: '/boshqaruv/tuzilmalar', icon: 'heart', count: 'student-orgs', roles: ['admin'] },
      { t: 'Hisobot', href: '/boshqaruv/hisobot', icon: 'chart' },
      { t: 'Tabriknomalar', href: '/boshqaruv/tabriknoma', icon: 'star', roles: ['admin'] },
      { t: 'Tug‘ilgan kunlar', href: '/boshqaruv/tugilgan-kun', icon: 'calendar', roles: ['admin'] },
      { t: 'Yetakchi kabinetlari', href: '/boshqaruv/yetakchi-kabinetlari', icon: 'lock', count: 'leader-requests', roles: ['admin'] },
    ],
  },
  {
    t: 'Sayt',
    items: [
      { t: 'Yangiliklar', href: '/boshqaruv/yangiliklar', icon: 'news', roles: KONTENT },
      { t: 'Tashkilot materiallari', href: '/boshqaruv/materiallar', icon: 'upload', count: 'org-materials', roles: KONTENT },
      { t: 'Reyting va monitoring', href: '/boshqaruv/reyting', icon: 'star', count: 'org-appeals', roles: KONTENT },
      {
        t: 'Faoliyat',
        roles: KONTENT,
        icon: 'calendar',
        sub: [
          { t: 'Yo‘nalishlar', href: '/boshqaruv/bolim/directions' },
          { t: 'Loyihalar', href: '/boshqaruv/bolim/projects' },
          { t: 'Tadbirlar', href: '/boshqaruv/bolim/events' },
          { t: 'Grantlar', href: '/boshqaruv/bolim/grants' },
          { t: 'Stipendiyalar', href: '/boshqaruv/bolim/stipends' },
          { t: 'Tanlovlar', href: '/boshqaruv/bolim/contests' },
          { t: 'Imtiyozlar', href: '/boshqaruv/bolim/benefits' },
          { t: 'Davlat mukofotlari', href: '/boshqaruv/bolim/awards' },
          { t: 'Volontyorlik yo‘nalishlari', href: '/boshqaruv/bolim/vol-directions' },
        ],
      },
      {
        t: 'Axborot xizmati',
        roles: KONTENT,
        icon: 'image',
        sub: [
          { t: 'Fotoalbomlar', href: '/boshqaruv/bolim/albums' },
          { t: 'Videolar', href: '/boshqaruv/bolim/videos' },
          { t: 'Press-relizlar', href: '/boshqaruv/bolim/press' },
          { t: 'OAVda Kengash haqida', href: '/boshqaruv/bolim/oav' },
        ],
      },
      {
        t: 'Biz haqimizda',
        roles: KONTENT,
        icon: 'layout',
        sub: [
          { t: 'Saytdagi OTT sahifalari', href: '/boshqaruv/bolim/otts' },
          { t: 'Kengash bo‘limlari', href: '/boshqaruv/bolim/departments' },
          { t: 'Kengash xodimlari', href: '/boshqaruv/bolim/staff' },
          { t: 'Hamkorlar', href: '/boshqaruv/bolim/partners' },
        ],
      },
      {
        t: 'Hujjatlar',
        roles: KONTENT,
        icon: 'file',
        sub: [
          { t: 'Normativ hujjatlar', href: '/boshqaruv/bolim/acts' },
          { t: 'Hujjatlar guruhlari', href: '/boshqaruv/bolim/act-groups' },
          { t: 'Kengash hujjatlari', href: '/boshqaruv/bolim/kengash-docs' },
          { t: 'Hujjat namunalari', href: '/boshqaruv/bolim/templates' },
        ],
      },
      {
        t: 'Sahifa matnlari',
        roles: KONTENT,
        icon: 'type',
        sub: [
          { t: 'Bosh sahifa', href: '/boshqaruv/sahifa/bosh-sahifa' },
          { t: 'Ittifoq haqida', href: '/boshqaruv/sahifa/ittifoq-sahifa' },
          { t: 'Markaziy Kengash', href: '/boshqaruv/sahifa/markaziy-kengash' },
          { t: 'A’zo bo‘lish', href: '/boshqaruv/sahifa/azolik-sahifa' },
          { t: 'Volontyorlik', href: '/boshqaruv/sahifa/volontyorlik-sahifa' },
          { t: 'Natijalar va hisobotlar', href: '/boshqaruv/sahifa/natijalar' },
        ],
      },
      {
        t: 'Sayt ma’lumotlari',
        roles: KONTENT,
        icon: 'settings',
        sub: [
          { t: 'Aloqa ma’lumotlari', href: '/boshqaruv/sahifa/aloqa' },
          { t: 'Ijtimoiy tarmoqlar', href: '/boshqaruv/sahifa/socials' },
          { t: 'Miqdorlar (BHM, stipendiya)', href: '/boshqaruv/sahifa/miqdorlar' },
        ],
      },
      { t: 'Savol va javoblar', href: '/boshqaruv/bolim/faqs', icon: 'help', roles: KONTENT },
      { t: 'Mualliflar', href: '/boshqaruv/bolim/authors', icon: 'pen', roles: KONTENT },
      { t: 'Rasmlar', href: '/boshqaruv/kutubxona', icon: 'image', roles: KONTENT },
      { t: 'Hujjat fayllari', href: '/boshqaruv/kutubxona?tur=fayl', icon: 'file', roles: KONTENT },
      { t: 'Matn xatolari', href: '/boshqaruv/kiruvchi/matn-xatolari', icon: 'alert', count: 'text-errors', roles: KIRUVCHI },
      { t: 'Statistika', href: '/boshqaruv/statistika', icon: 'chart' },
    ],
  },
  {
    t: 'Tizim',
    roles: ['admin'],
    items: [
      { t: 'Foydalanuvchilar', href: '/boshqaruv/foydalanuvchilar', icon: 'shield' },
      { t: 'Telegram guruhi', href: '/boshqaruv/telegram-guruh', icon: 'settings' },
    ],
  },
]

const ok = (roles: Role[] | undefined, role: Role) => !roles || roles.includes(role)

/** Foydalanuvçi roliga mos menyu: körinmaydigan band va böş guruhlar olib taşlanadi */
export function menuFor(role: Role): MenuGroup[] {
  return MENU.filter((grp) => ok(grp.roles, role))
    .map((grp) => ({ ...grp, items: grp.items.filter((it) => ok(it.roles, role)).map((it) => (it.sub ? { ...it, sub: it.sub.filter((x) => ok(x.roles, role)) } : it)) }))
    .filter((grp) => grp.items.length > 0)
}

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Administrator',
  muharrir: 'Muharrir',
  operator: 'Operator',
}

/** Menyu ostidagi “Mahkamlangan” bandlar */
export type Pinned = MenuLink & { color: 'yellow' | 'orange' | 'green' | 'pink' | 'blue'; roles?: Role[] }
export const PINNED: Pinned[] = [
  { t: 'Bosh sahifa matnlari', href: '/boshqaruv/sahifa/bosh-sahifa', color: 'yellow', roles: KONTENT },
  { t: 'Tadbirlar', href: '/boshqaruv/bolim/events', color: 'green', roles: KONTENT },
]
export const pinnedFor = (role: Role) => PINNED.filter((p) => ok(p.roles, role))

/** Manzil qaysi menyu guruhiga tegişli (yöl uçun): “Faoliyat”, “Sahifa matnlari”… */
export function groupOf(href: string): string | null {
  for (const g of MENU)
    for (const it of g.items) {
      if (it.sub?.some((x) => x.href === href)) return it.t
      if (it.href === href) return g.t ?? null
    }
  return null
}
