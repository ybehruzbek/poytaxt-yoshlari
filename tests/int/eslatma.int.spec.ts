import { beforeEach, describe, expect, it, vi } from 'vitest'

const yuborilgan: { m: string; p: Record<string, unknown> }[] = []
const xodimlar = vi.hoisted(() => ({ l: [] as Record<string, unknown>[] }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/tgchat/api', () => ({ tg: async (m: string, p: Record<string, unknown>) => (yuborilgan.push({ m, p }), { message_id: yuborilgan.length }) }))
vi.mock('@/lib/tgchat/yozish', () => ({ db: async () => ({ find: async () => ({ docs: xodimlar.l }) }), drizzle: async () => ({ execute: async () => ({ rows: [] }) }) }))
vi.mock('@/lib/boshqaruv/auth', () => ({ xodimNomidan: (_: unknown, f: () => unknown) => f() }))
vi.mock('@/lib/boshqaruv/qidiruv-actions', () => ({ qidir: async () => [] }))
vi.mock('@/lib/tgchat/panel', () => ({ panelTugmasi: (text: string, url: string) => ({ text, url }), xodimTop: async () => null }))
vi.mock('@/lib/tgchat/xodim', () => ({ xodimHisoboti: async () => '' }))
vi.mock('@/lib/tgchat/stol-statistika', () => ({ azolarStatistikasi: async () => '', tashrifStatistikasi: async () => '' }))
vi.mock('@/lib/tgchat/stol-bolim', () => {
  const B = [['yet', 'yetakchi arizalari', true], ['mur', 'murojaatlar', false]].map(([k, qisqa, admin]) => ({ k, t: qisqa, qisqa, admin }))
  return { stolBolimi: (k: string) => B.find((b) => b.k === k), xodimBolimlari: (u: { role: string }) => B.filter((b) => !b.admin || u.role === 'admin'), stolSonlari: async () => ({ yet: 3, mur: 7 }) }
})

import { shaxsiyXabar } from '@/lib/tgchat/stol-eslatma'
import { sozlamaOqi } from '@/lib/tgchat/stol-sozlama'

const band = new Set<string>()
const bandQil = async (l: string[]) => new Set(l.filter((k) => !band.has(k) && band.add(k)))
const boshat = async (l: string[]) => l.forEach((k) => band.delete(k))
const X = (kalit: string, qaror?: string) => ({ bolim: 'murojaat', kalit, sarlavha: 'Yangi murojaat', qatorlar: ['Namuna'], yol: '/', qaror }) as never
const yur = (vaqt: string, l: never[] = []) => shaxsiyXabar(async () => l, bandQil, boshat, new Date(`2026-12-30T${vaqt}:00Z`))
const admin = { id: 1, role: 'admin', tgId: '1', tgSozlama: null }

describe('Botdagi eslatmalar', () => {
  beforeEach(() => {
    yuborilgan.length = 0
    band.clear()
    xodimlar.l = [{ ...admin }]
  })
  it('standart vaqtda bitta xabar: sonlar va bo‘lim tugmalari', async () => {
    await yur('09:00')
    await yur('09:01')
    expect(yuborilgan.filter((x) => x.m === 'sendMessage')).toHaveLength(1)
    expect(yuborilgan[0].p.text).toBe('Kutayotganlar: yetakchi arizalari 3 ta, murojaatlar 7 ta.')
    expect(JSON.stringify(yuborilgan[0].p.reply_markup)).toContain('s:mur')
  })
  it('boshqa soatda, yarim soatdan keyin va kechasi kelmaydi', async () => {
    for (const v of ['10:00', '14:31', '23:00', '03:00']) await yur(v)
    expect(yuborilgan).toHaveLength(0)
  })
  it('operatorga faqat o‘z bo‘limlari', async () => {
    xodimlar.l = [{ ...admin, role: 'operator' }]
    await yur('14:00')
    expect(yuborilgan[0].p.text).toBe('Kutayotganlar: murojaatlar 7 ta.')
  })
  it('yangi a’zo haqida xabar bormaydi; darhol xabar faqat belgilangan bo‘limdan va bir marta', async () => {
    await yur('11:00', [X('murojaat:1', 'mur')])
    expect(yuborilgan).toHaveLength(0)
    xodimlar.l = [{ ...admin, tgSozlama: { darhol: ['mur'], vaqt: [] } }]
    const l = [X('azo:5'), X('rahbar:2', 'yet'), X('murojaat:2', 'mur')]
    await yur('11:01', l)
    await yur('11:02', l)
    expect(yuborilgan).toHaveLength(1)
    expect(yuborilgan[0].p.text).toBe('Yangi murojaat\nNamuna')
  })
  it('avvalgi eslatma o‘chadi', async () => {
    xodimlar.l = [{ ...admin, tgStol: { eslatma: 77 } }]
    await yur('18:05')
    expect(yuborilgan.at(-1)).toMatchObject({ m: 'deleteMessage', p: { message_id: 77 } })
  })
  it('buzuq sozlama standart holatga qaytadi', () => {
    expect(sozlamaOqi({ darhol: ['x', 'mur'], vaqt: [9, 3, 'a'] })).toEqual({ darhol: ['mur'], vaqt: [9] })
    expect(sozlamaOqi('x').vaqt).toEqual([9, 14, 18])
  })
})
