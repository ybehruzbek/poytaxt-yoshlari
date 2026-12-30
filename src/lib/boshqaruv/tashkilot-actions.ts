'use server'

import { sql } from '@payloadcms/db-postgres'
import { revalidatePath } from 'next/cache'

import { kengashOttlari } from '@/lib/guvohnoma/rahbar'
import { logError } from '@/lib/log-error'
import { drizzle } from '@/lib/tgchat/yozish'

import { getUser } from './auth'
import { str } from './guard'
import { ruxsatYoq } from './ruxsat'
import { isIshHolati } from './tashkilot-holat'

/** OTTda yetakchi saylash ishining holati, mas’uli va izohi */
export async function ishSaqla(ottIn: string, x: { holat: string; masul: string; izoh: string }): Promise<{ ok: boolean; message: string }> {
  const u = await getUser()
  if (!u || (u.role !== 'admin' && u.role !== 'operator')) return { ok: false, message: await ruxsatYoq() }
  const ott = str(ottIn, 300)
  if (!isIshHolati(x?.holat) || !(await kengashOttlari()).includes(ott)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  try {
    const [masul, izoh] = [str(x.masul, 120).replace(/\s+/g, ' ').trim(), str(x.izoh, 2000).trim()]
    await (await drizzle()).execute(sql`INSERT INTO "tashkilot_ishi" ("place", "holat", "masul", "izoh", "kim", "updated_at", "created_at") VALUES (${ott}, ${x.holat || null}, ${masul || null}, ${izoh || null}, ${u.name}, now(), now())
      ON CONFLICT ("place") DO UPDATE SET "holat" = excluded."holat", "masul" = excluded."masul", "izoh" = excluded."izoh", "kim" = excluded."kim", "updated_at" = now()`)
    revalidatePath('/boshqaruv/tashkilotlar', 'layout')
    return { ok: true, message: 'Saqlandi' }
  } catch (e) {
    logError('tashkilot-ishi', e)
    return { ok: false, message: 'Saqlab bo‘lmadi. Qayta urinib ko‘ring.' }
  }
}
