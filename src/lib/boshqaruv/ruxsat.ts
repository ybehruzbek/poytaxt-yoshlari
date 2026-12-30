import 'server-only'

import { getUser } from './auth'
import { KIRISH_TUGADI } from './matnlar'

/** Amal rad etilganda sababi: kirish muddati tugagani bilan huquq yetmasligi bir xil xabar bermaydi */
export const ruxsatYoq = async (matn = 'Bu amal uchun ruxsat yo‘q.'): Promise<string> => ((await getUser()) ? matn : KIRISH_TUGADI)
