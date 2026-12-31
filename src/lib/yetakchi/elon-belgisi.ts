import { toYangiAlifbo } from '@/lib/alifbo'

/** E’lon sarlavhasi: a’zo e’longa javob (Reply) yozsa, xabar yetakchiga borishi shundan bilinadi */
export const ELON_BELGI = 'yoshlar yetakchisining e’loni'
/** Bot matnni yangi alifboda yoki ruscha yuboradi, Telegram esa Reply bilan birga aynan shu ko‘rinishini qaytaradi */
export const elonmi = (matn?: string): boolean => {
  const bosh = matn?.split('\n')[0] ?? ''
  return bosh.endsWith(ELON_BELGI) || bosh.endsWith(toYangiAlifbo(ELON_BELGI)) || bosh.startsWith('Объявление лидера молодежи')
}
