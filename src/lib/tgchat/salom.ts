import 'server-only'

import { yetakchiByChat } from '@/lib/guvohnoma/rahbar'
import { getSocials } from '@/lib/socials-server'
import type { TgChat } from '@/payload-types'

import { tg } from './api'
import { BLOK_QOIDA } from './blok-matn'
import { SAVOLLAR } from './savol'
import { tarmoqTugmalari } from './stori'
import { azomi } from './tasdiq'
import { xavfsiz } from './xodim-matn'
import { type Tugma, yoz } from './yozish'

const SITE = (process.env.NEXT_PUBLIC_SERVER_URL || '').replace(/\/$/, '')

const BANDLAR: [string, string][] = [
  ['Ittifoqqa a’zo bo‘lasiz.', 'Ariza shu yerning o‘zida to‘ldiriladi, rasmiy elektron guvohnomangiz shu suhbatga keladi.'],
  ['Hujjatlaringizni o‘zingiz yuritasiz.', 'Suratingizni almashtirasiz, guvohnomangizni istalgan paytda yuklab olasiz, arizalaringiz holatini kuzatasiz.'],
  ['O‘sib borasiz.', 'A’zo, Faol, Tashabbuskor, Peshqadam: ishtirokingiz va tashabbuslaringiz Sizni keyingi bosqichga olib chiqadi.'],
  ['Yutuqlaringizni jamlaysiz.', 'Til, sport, tanlov va ko‘nikmalaringizdan tayyor portfolio tuziladi. Uni ish beruvchi yoki grant komissiyasiga ko‘rsatasiz.'],
  ['Mas’uliyatni o‘z zimmangizga olasiz.', 'Yoshlar yetakchisi, koordinator yoki volontyor bo‘lib, tengdoshlaringizni ortingizdan ergashtirasiz.'],
  ['Fikringizni yetkazasiz.', 'Yoshlar yetakchingiz va Kengashga yozasiz, javobi ham shu suhbatga keladi.'],
]

/** /start: bot kimniki, bu yerda nimalar qilish mumkin, qanday boshlanadi, qanday qoidalar bor. Tugmasi odamning o‘rniga qarab boshqacha */
export async function salomBer(chat: TgChat): Promise<void> {
  const ism = chat.name?.trim().split(/\s+/)[0]
  const [azo, yetakchi, tarmoq] = await Promise.all([azomi(chat.id), yetakchiByChat(chat.id), getSocials()])
  const b = (s: string) => `<b>${xavfsiz(s)}</b>`
  const qismlar = [
    b(`Assalomu alaykum${ism ? `, ${ism}` : ''}!`),
    'Sizni O‘zbekiston yoshlar ittifoqi Toshkent shahar hududiy Kengashining rasmiy botida qutlaymiz.',
    'Har bir yoshning g‘oyasi, bilimi va tashabbusi qadrli. Ittifoq Sizga o‘zingizni ko‘rsatish, yangi do‘stlar orttirish va shahrimiz hayotida faol ishtirok etish uchun imkoniyat yaratadi. Bu bot shu yo‘lda doimiy yordamchingiz bo‘ladi.',
    `${b('A’zolik hamma yosh uchun ochiq')}\n\n14 yoshdan 30 yoshgacha: maktab o‘quvchilari, texnikum va kollej o‘quvchilari, talabalar, korxona, tashkilot va muassasalarda ishlayotganlar, harbiy xizmatchi va kursantlar.`,
    `${b('Bu yerda Siz')}\n\n${BANDLAR.map(([t, m]) => `${b(t)} ${xavfsiz(m)}`).join('\n\n')}`,
    'Hammasi Telegramning o‘zida: parol, brauzer yoki alohida ilova kerak emas.',
    `${b('Bilib qo‘ying')}\n\n${tarmoq.telegram ? 'Ariza yuborish uchun “Poytaxt yoshlari” kanalimizga obuna bo‘lish shart. Boshqa sahifalarimizni ham kuzatib boring: tadbir, tanlov va grantlar avval o‘sha yerda e’lon qilinadi.\n\n' : ''}${xavfsiz(BLOK_QOIDA)}`,
    b(yetakchi ? 'Ishni boshlash uchun kabinetingizni oching.' : azo ? 'Davom etish uchun kabinetingizni oching.' : 'Birinchi qadamni bugun qo‘ying: pastdagi tugmani bosing.'),
  ]
  const https = SITE.startsWith('https://')
  const och = (text: string, yol: string): Tugma => (https ? { text, web_app: { url: `${SITE}/uz${yol}` } } : { text, url: `${SITE}/uz${yol}` })
  const tugmalar: Tugma[][] = [
    [yetakchi ? och('Kabinetni ochish', '/yetakchi') : och(azo ? 'Kabinetni ochish' : 'Boshlash', '/ilova')],
    ...tarmoqTugmalari(tarmoq).reduce<Tugma[][]>((l, t, i) => (i % 2 ? [...l.slice(0, -1), [...l[l.length - 1], t]] : [...l, [t]]), []),
    [SAVOLLAR],
  ]
  const text = qismlar.join('\n\n')
  const m = await tg<{ message_id: number }>('sendMessage', {
    chat_id: chat.chatId,
    parse_mode: 'HTML',
    text,
    link_preview_options: https ? { url: `${SITE}/img/bot/salom.jpg`, prefer_large_media: true, show_above_text: true } : { is_disabled: true },
    reply_markup: { inline_keyboard: tugmalar },
  })
  await yoz(chat.id, { dir: 'out', text: text.replace(/<[^>]+>/g, ''), key: `${chat.chatId}:${m.message_id}` })
}
