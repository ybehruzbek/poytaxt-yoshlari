import type { Access } from 'payload'

/**
 * Ruxsatlar: Admin — hammasi; Muharrir — barça kontent; Operator — faqat murojaatlar.
 * Kontent hamma uçun öqiladi (sayt şundan çiziladi), özgartiriş — admin va muharrir, öçiriş — faqat admin.
 */
type U = { role?: string | null } | null | undefined

export const isAdmin = (user: U) => user?.role === 'admin'
export const isEditor = (user: U) => user?.role === 'admin' || user?.role === 'muharrir'

export const kontent = {
  read: (() => true) as Access,
  readVersions: (({ req: { user } }) => isEditor(user)) as Access,
  create: (({ req: { user } }) => isEditor(user)) as Access,
  update: (({ req: { user } }) => isEditor(user)) as Access,
  delete: (({ req: { user } }) => isAdmin(user)) as Access,
}

/** Qoralamasi bor kontent: e’lon qilinmagani faqat kontent xodimlariga ochiq */
export const qoralamali = { ...kontent, read: (({ req: { user } }) => (isEditor(user) ? true : { _status: { equals: 'published' } })) as Access }

/** Yagona sahifa (global) uçun */
export const sahifa = {
  read: (() => true) as Access,
  readVersions: (({ req: { user } }) => isEditor(user)) as Access,
  update: (({ req: { user } }) => isEditor(user)) as Access,
}

/** Menyuda faqat kontent bilan işlaydiganlarga körinadi (operator körmaydi) */
export const kontentYashirin = ({ user }: { user: unknown }) => !isEditor(user as U)

/** Kiruvchi xabarlar faqat /boshqaruv da: eski /admin guvohnoma qoidalari va xabarlarni chetlab o‘tardi */
export const murojaatYashirin = () => true
