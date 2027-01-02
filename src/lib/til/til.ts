/** Til tanlovi: bot, kabinet va ariza shakllari uchun umumiy. Saytning qolgan sahifalari hozircha faqat o‘zbekcha */
export type Til = 'uz' | 'ru'
export const isTil = (x: unknown): x is Til => x === 'uz' || x === 'ru'
export const TIL_COOKIE = 'til'
export const TIL_EVENT = 'til-change'
/** Ruscha chiqadigan sahifalar */
export const RU_ZONA = /^\/uz\/(?:kabinet|yetakchi|ilova|guvohnoma|tekshiruv|faoliyat\/talabalar-tuzilmalari|boglanish\/(?:azo-bolish|yetakchi-guvohnomasi|murojaat))(?:\/|$)/
