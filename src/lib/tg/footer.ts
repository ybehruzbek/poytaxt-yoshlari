/**
 * “Poytaxt yoshlari” kanalidagi har bir post tagidagi doimiy blok (kanal postlaridagi shablon bilan bir xil).
 * Ikonkalar — kanal ishlatadigan premium (custom) emoji ID'lari. Telegram ularni faqat Fragment'da
 * kolleksion username olingan botlarga ko'rsatadi; boshqa holatda o'rnida oddiy emoji chiqadi.
 */
export const TG_FOOTER_TITLE = 'Bizni kuzatishda davom eting!'

type Item = { emoji: string; id: string; label: string; url: string }

export const TG_FOOTER_ROWS: Item[][] = [
  [
    { emoji: '🕊', id: '5271663479248396362', label: 'Telegram', url: 'https://t.me/poytaxtyoshlari_yi' },
    { emoji: '📱', id: '5274250204906790114', label: 'Instagram', url: 'https://www.instagram.com/yoshlar.uzb/' },
  ],
  [
    { emoji: '📱', id: '5274008771910180468', label: 'Facebook', url: 'https://www.facebook.com/share/1DZFdJ2wTc/?mibextid=wwXIfr' },
    { emoji: '📺', id: '5271688506022831141', label: 'YouTube', url: 'https://www.youtube.com/channel/UCp553JzrAjcRLuey-rNTMDA' },
  ],
]

const TITLE_EMOJI = { emoji: '🔎', id: '5976655487276421359' }

const e = (x: { emoji: string; id: string }) => `<tg-emoji emoji-id="${x.id}">${x.emoji}</tg-emoji>`

/** Telegram HTML ko'rinishi */
export function footerHtml() {
  const rows = TG_FOOTER_ROWS.map((r) => r.map((i) => `${e(i)} <a href="${i.url.replace(/&/g, '&amp;')}">${i.label}</a>`).join(' | '))
  return [`${e(TITLE_EMOJI)} <b>${TG_FOOTER_TITLE}</b>`, ...rows].join('\n')
}

/** Admin paneldagi oldindan ko'rish uchun oddiy matn */
export function footerText() {
  const rows = TG_FOOTER_ROWS.map((r) => r.map((i) => `${i.emoji} ${i.label}`).join(' | '))
  return [`${TITLE_EMOJI.emoji} ${TG_FOOTER_TITLE}`, ...rows].join('\n')
}
