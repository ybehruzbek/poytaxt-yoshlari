/**
 * Yangiliklardagi oddiy matn manzillarini bosiladigan havolaga aylantiradi (lokal baza uchun; serverda xuddi shu
 * ishni 20261128_220000_havolalar migratsiyasi bajaradi). Qoidalar: src/lib/havolalar.ts
 *   pnpm havolalar         — nechta havola qo'shilishini sanaydi, bazaga yozmaydi
 *   pnpm havolalar --yoz   — o'zgartiradi (bitta tranzaksiyada)
 */
import 'dotenv/config'
import { createRequire } from 'node:module'

import { bazadaHavolalar } from '../src/lib/havolalar'

const YOZ = process.argv.includes('--yoz')
const req = createRequire(createRequire(import.meta.url).resolve('@payloadcms/db-postgres'))
type PgClient = {
  connect: () => Promise<void>
  query: (q: string, p?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>
  end: () => Promise<void>
}
const { Client } = req('pg') as { Client: new (o: { connectionString?: string }) => PgClient }

const client = new Client({ connectionString: process.env.DATABASE_URL })
await client.connect()
await client.query('begin')
try {
  const r = await bazadaHavolalar(async (q, p) => (await client.query(q, p)).rows, YOZ)
  await client.query(YOZ ? 'commit' : 'rollback')
  for (const [t, x] of Object.entries(r)) console.log(`${t}: ${x.yozuv} ta yozuv, ${x.havola} ta havola`)
  if (!YOZ) console.log('Yozish uchun: pnpm havolalar --yoz')
} catch (e) {
  await client.query('rollback')
  throw e
} finally {
  await client.end()
}
