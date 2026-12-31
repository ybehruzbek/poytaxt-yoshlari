import type { User } from '@/payload-types'

/** E’lon qilish va rad etish vakolati: administrator, matbuot xizmati rahbari yoki muddati tugamagan o‘rinbosar */
export const elonHuquqi = (u: Pick<User, 'role' | 'elonVakolat' | 'elonMuddat'> | null | undefined) => u?.role === 'admin' || (u?.role === 'muharrir' && !!u.elonVakolat && (!u.elonMuddat || new Date(u.elonMuddat).getTime() > Date.now()))

export const TASHKILOTNIKI = 'Bu yangilik boshlang‘ich tashkilot materialidan olingan. Uni e’lon qilish va saytdan olish matbuot xizmati rahbariga ruxsat etilgan.'
