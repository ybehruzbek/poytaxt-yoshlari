// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest'

import { tg, TgXato } from '@/lib/tgchat/api'

afterEach(() => (vi.unstubAllGlobals(), vi.unstubAllEnvs()))
const javob = (s: number, j: unknown) => new Response(JSON.stringify(j), { status: s })

it('Telegram chegarasidan oshgan xabar yo‘qolmaydi, aytilgan vaqtdan keyin qayta yuboriladi', async () => {
  vi.stubEnv('TG_CHAT_BOT_TOKEN', '1:SINOV_SINOV_SINOV_SINOV')
  let n = 0
  vi.stubGlobal('fetch', async () => (++n < 3 ? javob(429, { ok: false, description: 'Too Many Requests', parameters: { retry_after: 0.2 } }) : javob(200, { ok: true, result: 7 })))
  expect(await tg('sendMessage', {})).toBe(7)
  expect(n).toBe(3)
})
it('boshqa xatoda qayta urinilmaydi', async () => {
  vi.stubEnv('TG_CHAT_BOT_TOKEN', '1:SINOV_SINOV_SINOV_SINOV')
  let n = 0
  vi.stubGlobal('fetch', async () => (n++, javob(403, { ok: false, description: 'blocked' })))
  await expect(tg('sendMessage', {})).rejects.toBeInstanceOf(TgXato)
  expect(n).toBe(1)
})
