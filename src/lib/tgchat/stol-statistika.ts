import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { amaldagiAzo } from '@/lib/guvohnoma/amaldagi-azo'
import { DARAJALAR } from '@/lib/guvohnoma/daraja'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { logError } from '@/lib/log-error'
import { bandNomi } from '@/lib/shaxs'
import { davrStat, sozlangan } from '@/lib/statistika/cloudflare'
import { manbalar, menyuNomi, qurilmaNomi, sahifalar } from '@/lib/statistika/nomlar'

import { son, xavfsiz } from './xodim-matn'
import { drizzle } from './yozish'

/** Botdagi statistika: a’zolar tarkibi va saytga tashrif. Davr hisobotlari (bugun, 7 va 30 kun) — xodim.ts */
const HOST = new URL(process.env.NEXT_PUBLIC_SERVER_URL || 'https://yoshkent.uz').hostname
const foiz = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : '0%')
const royxat = (l: { t: string; n: number }[]) => l.map((x, i) => `${i + 1}. ${xavfsiz(x.t)}: <b>${son(x.n)}</b>`)

export async function azolarStatistikasi(): Promise<string> {
  const d = await drizzle()
  const bugun = bugunSana()
  // amaldagi guvohnoma: bekor qilinmagan va muddati tugamagan
  const H = sql`"cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL AND ("cert_valid_until" IS NULL OR "cert_valid_until" >= ${bugun})`
  const guruh = async (u: string, n: number) => (await d.execute(sql`SELECT ${sql.identifier(u)}::text AS t, count(*)::int AS n FROM "memberships" WHERE ${amaldagiAzo()} AND ${sql.identifier(u)} IS NOT NULL GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT ${n}`)).rows as { t: string; n: number }[]
  const [bosh, daraja, band, hudud, joy, rah] = await Promise.all([
    d.execute(sql`SELECT count(*)::int AS jami, count(*) FILTER (WHERE "gender" = 'erkak')::int AS erkak, count(*) FILTER (WHERE "gender" = 'ayol')::int AS ayol,
      count(*) FILTER (WHERE "created_at" >= ((now() AT TIME ZONE 'Asia/Tashkent')::date::timestamp AT TIME ZONE 'Asia/Tashkent'))::int AS k1,
      count(*) FILTER (WHERE "created_at" > now() - interval '7 days')::int AS k7, count(*) FILTER (WHERE "created_at" > now() - interval '30 days')::int AS k30 FROM "memberships" WHERE ${amaldagiAzo()}`),
    guruh('level', 4),
    guruh('band', 3),
    guruh('region', 14),
    guruh('place', 10),
    d.execute(sql`SELECT count(*) FILTER (WHERE "post" = 'yetakchi')::int AS yet, count(*) FILTER (WHERE "post" <> 'yetakchi')::int AS koor, (SELECT count(*)::int FROM "volunteers" WHERE ${H}) AS vol FROM "officers" WHERE ${H}`),
  ])
  const b = bosh.rows[0] as Record<string, number>
  const r = rah.rows[0] as Record<string, number>
  return [
    `<b>Guvohnomali a’zolar: ${son(b.jami)}</b>`,
    `Bugun: +${son(b.k1)}, 7 kunda: +${son(b.k7)}, 30 kunda: +${son(b.k30)}`,
    `Erkaklar: ${son(b.erkak)} (${foiz(b.erkak, b.jami)}), ayollar: ${son(b.ayol)} (${foiz(b.ayol, b.jami)})`,
    '',
    '<b>Bosqichlar</b>',
    ...DARAJALAR.map((x) => `${x.t}: ${son(daraja.find((y) => y.t === x.v)?.n ?? 0)}`),
    ...(band.length ? ['', '<b>Bandligi</b>', ...band.map((x) => `${bandNomi(x.t)}: ${son(x.n)}`)] : []),
    '',
    '<b>Yetakchilar va volontyorlar</b>',
    `Yoshlar yetakchilari: ${son(r.yet)}`,
    `Koordinatorlar: ${son(r.koor)}`,
    `Volontyorlar: ${son(r.vol)}`,
    ...(joy.length ? ['', '<b>Eng ko‘p a’zo bo‘lgan tashkilotlar</b>', ...royxat(joy)] : []),
    ...(hudud.length ? ['', '<b>Hududlar</b>', ...royxat(hudud)] : []),
  ].join('\n')
}

export async function tashrifStatistikasi(): Promise<string> {
  const s = sozlangan() ? await davrStat(7).catch((e) => (logError('bot-statistika', e), null)) : null
  if (!s) return '<b>Saytga tashrif</b>\nStatistika hozir ochilmadi. Birozdan keyin qayta urinib ko‘ring.'
  return [
    '<b>Saytga tashrif, oxirgi 7 kun</b>',
    `Tashriflar: ${son(s.jami.tashrif)}`,
    `Ko‘rilgan sahifalar: ${son(s.jami.koris)}`,
    '',
    '<b>Eng ko‘p ochilgan sahifalar</b>',
    ...royxat(sahifalar(s.sahifa).slice(0, 10).map((x) => ({ t: menyuNomi(x.k) ?? decodeURI(x.k).slice(0, 70), n: x.koris }))),
    '',
    '<b>Qayerdan kirishgan</b>',
    ...royxat(manbalar(s.manba, HOST).slice(0, 6).map((x) => ({ t: x.k, n: x.tashrif }))),
    '',
    '<b>Qurilmalar</b>',
    ...s.qurilma.slice(0, 4).map((x) => `${qurilmaNomi(x.k)}: ${foiz(x.tashrif, s.jami.tashrif)}`),
  ].join('\n')
}
