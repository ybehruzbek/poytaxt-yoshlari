/** “Poytaxt yoshlari” Telegram kanali. Sayt kanalni o'qimaydi, unga faqat yangilik yuboradi (post.ts). */
export const CHANNEL = 'poytaxtyoshlari_yi'

export type TgPost = {
  id: number
  date: string
  text: string
  photos: string[]
  videoThumbs: string[]
  forwardedFrom: string
}
