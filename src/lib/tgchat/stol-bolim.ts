import 'server-only'

import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { sql } from '@payloadcms/db-postgres'

import { bosqichBer, bosqichRad } from '@/lib/boshqaruv/bosqich-actions'
import { murojaatgaJavob, natijaniQabulQil } from '@/lib/boshqaruv/ijro-actions'
import { setInboxStatus } from '@/lib/boshqaruv/inbox-actions'
import { APPEAL_TYPE } from '@/lib/boshqaruv/inbox-config'
import { radEt, tasdiqla } from '@/lib/boshqaruv/officer-actions'
import { javobShartEmas, javobYubor, yetakchigaYubor } from '@/lib/boshqaruv/suhbat-actions'
import { arizaJoyi } from '@/lib/boshqaruv/tahrir-actions'
import { takrorQaror } from '@/lib/boshqaruv/takror-actions'
import { kunOldin, sanaVaqt } from '@/lib/boshqaruv/vaqt'
import { sorovRad, sorovTasdiq } from '@/lib/boshqaruv/yetakchi-sorov-actions'
import { SURATLAR } from '@/lib/guvohnoma/chizish'
import { darajaNomi, guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { toliqNom } from '@/lib/guvohnoma/kengash-nomi'
import { lavozim, tasdiqTosigi, YETAKCHI_EMAS } from '@/lib/guvohnoma/lavozim'
import { bugunSana, nuqtali, rahbarMuddati } from '@/lib/guvohnoma/muddat'
import { ottlarRoyxati } from '@/lib/guvohnoma/ottlar'
import { ozgarishlar } from '@/lib/guvohnoma/tahrir-matn'
import { oxshashOttlar } from '@/lib/joy-nomi'
import { JOYI_TOGRI, radSabablari, ROYXATSIZ, TUZATISH } from '@/lib/guvohnoma/takror'
import { volRadSabablari } from '@/lib/guvohnoma/volontyor-rad'
import { telefonKorinish } from '@/lib/telefon'
import { isNatija, NATIJA } from '@/lib/yetakchi/ijro-matn'
import { yaqinIsm } from '@/lib/yetakchi/malumot'
import type { MembershipPhoto, User } from '@/payload-types'

import { boshqaYetakchi, DAVO } from './faoliyat'
import { xavfsiz } from './xodim-matn'
import { db, drizzle } from './yozish'

/**
 * Botdagi ish stolining bo‘limlari. Har biri navbatni, ariza kartasini va paneldagi amalning o‘zini beradi: tekshiruv, tarix va
 * odamga boradigan xabar panel bilan bir xil. Ko‘rsatish tartibi — stol.ts.
 */
export type R = { ok: boolean; message: string }
/** `sora` — bosilganda avval so‘raladi; `rad` — sababi so‘raladi; `javob` — matn yoziladi */
export type Amal = { k: string; t: string; sora?: string; rad?: boolean; javob?: boolean }
export type Karta = { nom: string; matn: string; surat?: Buffer | null; amallar: Amal[]; yol: string; iz: string; /** shu yozuvga xos rad sabablari */ sabablar?: string[] }
export type BolimK = 'yet' | 'tah' | 'bos' | 'vol' | 'mur' | 'suh'
export type StolBolimi = {
  k: BolimK
  /** menyudagi nomi va eslatmadagi qisqa nomi */
  t: string
  qisqa: string
  admin: boolean
  yol: string
  navbat: () => Promise<{ id: string; at: string }[]>
  /** navbatga kirmagan yozuvlar haqida: oxirgi ekranda ko‘rinadi */
  izoh?: () => Promise<string>
  karta: (id: string) => Promise<Karta | null>
  bajar: (id: string, amal: string, matn: string) => Promise<R>
  sabablar?: string[]
  /** karta ko‘rsatildi: suhbat panelda ham o‘qilgan bo‘ladi */
  korildi?: (id: string) => Promise<unknown>
}

const X = xavfsiz
const q = (t: string, v: string | null | undefined): string | false => (v ? `${t}: <b>${X(v)}</b>` : false)
const qisqart = (s: string | null | undefined, n: number) => {
  const x = (s ?? '').trim()
  return x.length > n ? `${x.slice(0, n)}… (davomi panelda)` : x
}
const izi = (x: unknown) => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 10)
/** Bo‘sh maydon tashlab ketiladi; “” — bloklar orasidagi bitta bo‘sh qator */
const yig = (...l: (string | false)[]) => l.reduce<string[]>((r, x) => (x === false || (!x && !r.at(-1)) ? r : [...r, x]), []).join('\n').trim()
const kutdi = (iso: string) => {
  const k = kunOldin(iso)
  return k > 0 ? `${k} kundan beri kutmoqda` : 'Bugun kelgan'
}
async function suratOl(p: number | MembershipPhoto | null | undefined): Promise<Buffer | null> {
  const f = p && typeof p === 'object' ? p.filename : null
  return f ? readFile(path.join(SURATLAR, path.basename(f))).catch(() => null) : null
}
const royxat = async (s: ReturnType<typeof sql>) => (await (await drizzle()).execute(s)).rows.map((x) => ({ id: String(x.id), at: String(x.at) }))
const AT = (c: string) => sql.raw(`to_char(${c} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US') AS at`)
const ol = { depth: 1, overrideAccess: true, disableErrors: true } as const
const raqam = (id: string) => Number(id.replace(/^[a-z]/, ''))
const NOTOGRI: R = { ok: false, message: 'Noto‘g‘ri so‘rov.' }
const HAMMASI = (p: string, id: number) => `/boshqaruv/kiruvchi/${p}?holat=all&id=${id}`

const yetakchi: StolBolimi = {
  k: 'yet',
  t: 'Yetakchi va koordinatorlar',
  qisqa: 'yetakchi arizalari',
  admin: true,
  yol: '/boshqaruv/kiruvchi/yetakchilar',
  sabablar: ['Arizadagi ma’lumotlar tasdiqlanmadi', 'Oliy ta’lim tashkiloti yoki bo‘linma noto‘g‘ri ko‘rsatilgan', 'Saylangan sana noto‘g‘ri ko‘rsatilgan', 'Surat talabga mos emas'],
  navbat: () => royxat(sql`SELECT "id", ${AT('created_at')} FROM "officers" WHERE "status" = 'yangi' AND "cert_no" IS NULL AND ("post" NOT IN ('fakultet', 'yonalish', 'fakyonalish') OR "leader_review" IS NOT NULL) ORDER BY "created_at", "id"`),
  // yetakchisi yo‘q OTTlarning arizalari bo‘yicha hozir qaror qilib bo‘lmaydi: navbatga kirmaydi, soni aytiladi
  async izoh() {
    const n = Number((await (await drizzle()).execute(sql`SELECT count(*)::int AS n FROM "officers" WHERE "status" = 'yangi' AND "cert_no" IS NULL AND "post" IN ('fakultet', 'yonalish', 'fakyonalish') AND "leader_review" IS NULL`)).rows[0]?.n)
    return n > 0 ? `Yana ${n} ta koordinator arizasi OTTida guvohnomali yetakchi yo‘qligi uchun kutmoqda. Yetakchiga guvohnoma berilgach, ular unga o‘zi o‘tadi.` : ''
  },
  async karta(id) {
    const o = await (await db()).findByID({ collection: 'officers', id: raqam(id), ...ol })
    if (!o || o.status !== 'yangi' || o.certNo) return null
    const tosiq = tasdiqTosigi(o)
    const boshqa = o.post === 'yetakchi' ? await boshqaYetakchi(o.place, o.name) : null
    const javob = !o.leaderReview ? false : q('OTT yetakchisining javobi', o.leaderReview === 'ha' ? `tasdiqladi${o.leaderReviewAt ? `, ${sanaVaqt(o.leaderReviewAt)}` : ''}` : `rad etdi${o.leaderNote ? `, sababi: ${o.leaderNote}` : ''}`)
    return {
      nom: o.name,
      matn: yig(`<b>${X(o.name)}</b>`, X(toliqNom(o)), '', q(lavozim(o.post).sana, nuqtali(o.appointedAt)), q('Amal qilish muddati', nuqtali(rahbarMuddati(o.post, o.appointedAt))), q('Kursi', o.course), q('Ta’lim yo‘nalishi', o.major), javob, tosiq ? `\n${X(tosiq)}` : !o.photo && 'Surati yo‘q: tasdiqlash uchun panelda ko‘rib chiqing', o.post === 'yetakchi' && boshqa ? `\n<b>${yaqinIsm(boshqa, o.name) ? 'Saytda ism boshqacha yozilgan, bir odam ekanini tekshiring' : 'Saytda bu OTT yetakchisi boshqa'}:</b> ${X(boshqa)}` : false, !!o.note?.includes(DAVO) && X(DAVO), '', kutdi(o.createdAt)),
      surat: await suratOl(o.photo),
      sabablar: o.post === 'yetakchi' ? [YETAKCHI_EMAS, ...(yetakchi.sabablar ?? [])] : undefined,
      amallar: [...(o.photo && !tosiq ? [{ k: 'ha', t: 'Tasdiqlash' }] : []), { k: 'rad', t: 'Rad etish', rad: true }],
      yol: HAMMASI('yetakchilar', o.id),
      iz: izi([o.name, o.post, o.place, o.unit, o.direction, o.appointedAt, o.course, o.major, o.leaderReview, o.leaderNote, o.photo && typeof o.photo === 'object' ? o.photo.id : o.photo]),
    }
  },
  async bajar(id, amal, matn) {
    if (amal === 'rad') return radEt(raqam(id), matn)
    const o = await (await db()).findByID({ collection: 'officers', id: raqam(id), depth: 0, overrideAccess: true, disableErrors: true })
    if (!o || amal !== 'ha') return NOTOGRI
    return tasdiqla(o.id, o.appointedAt, rahbarMuddati(o.post, o.appointedAt), o.unit ?? '')
  },
}

const SOROV: Record<string, string> = { biriktirish: 'Saytdagi yetakchi sahifasini o‘ziga biriktirish', yetakchi: 'Yetakchining ma’lumotini o‘zgartirish', koordinator: 'Koordinatorning ma’lumotini o‘zgartirish', chiqarish: 'Koordinatorni chiqarish', sahifa: 'Saytdagi sahifa' }
const farqMatni = (l: { t: string; eski: string; yangi: string }[]) => l.slice(0, 12).map((x) => `${X(x.t)}: ${X(qisqart(x.eski, 80) || 'ko‘rsatilmagan')} → <b>${X(qisqart(x.yangi, 80) || 'ko‘rsatilmagan')}</b>`)

/** “l12” — yetakchining so‘rovi, “a34” — a’zoning tekshirish kerak bo‘lgan arizasi yoki tuzatish so‘rovi */
const tahrirlash: StolBolimi = {
  k: 'tah',
  t: 'Guvohnomani tahrirlash',
  qisqa: 'guvohnomani tahrirlash',
  admin: true,
  yol: '/boshqaruv/kiruvchi/azolik',
  sabablar: ['So‘ralgan o‘zgarish tasdiqlanmadi', 'Yangi surat talabga mos emas', 'Ism yoki familiya hujjatdagidek yozilmagan'],
  navbat: () =>
    royxat(sql`SELECT * FROM (
      SELECT 'l' || "id" AS id, "created_at" AS t, ${AT('created_at')} FROM "leader_requests" WHERE "status" = 'kutmoqda'
      UNION ALL SELECT 'a' || "id", "created_at", ${AT('created_at')} FROM "memberships" WHERE "status" = 'tekshir' AND "cert_no" IS NULL) x ORDER BY t, id`),
  async karta(id) {
    const payload = await db()
    if (id[0] === 'l') {
      const s = await payload.findByID({ collection: 'leader-requests', id: raqam(id), ...ol })
      if (!s || s.status !== 'kutmoqda') return null
      const f = (Array.isArray(s.data) ? s.data : []) as { t: string; eski: string; yangi: string }[]
      const nom = s.targetName || 'Nomi ko‘rsatilmagan'
      return {
        nom,
        matn: yig(`<b>${X(nom)}</b>`, X(s.place), '', q('So‘rov', SOROV[s.kind] ?? s.kind), ...farqMatni(f), !!s.photo && 'Yangi surat yuborilgan', s.note ? `Izohi: ${X(qisqart(s.note, 300))}` : false, '', kutdi(s.createdAt)),
        surat: await suratOl(s.photo as number | MembershipPhoto | null),
        amallar: [{ k: 'ha', t: 'Tasdiqlash' }, { k: 'rad', t: 'Rad etish', rad: true }],
        yol: '/boshqaruv/yetakchi-kabinetlari',
        iz: izi([s.data, s.kind, s.targetName, s.updatedAt]),
      }
    }
    const a = await payload.findByID({ collection: 'memberships', id: raqam(id), ...ol })
    if (!a || a.status !== 'tekshir' || a.certNo) return null
    const eskiId = a.dupOf && typeof a.dupOf === 'object' ? a.dupOf.id : a.dupOf
    const e = eskiId ? await payload.findByID({ collection: 'memberships', id: eskiId, ...ol }) : null
    const tuzatish = a.checkReason === TUZATISH
    const tg = (x: typeof a) => (x.tgChat && typeof x.tgChat === 'object' ? x.tgChat : null)
    const hisob = (x: typeof a) => [telefonKorinish(x.phone), tg(x)?.username ? `@${tg(x)!.username}` : (tg(x)?.name ?? 'Telegrami yo‘q')].filter(Boolean).join(', ')
    // guvohnoma boshqa Telegram hisobiga o‘tadigan qaror botda qabul qilinmaydi: ikki yozuv suratlari bilan panelda solishtiriladi
    // o‘qish joyi ro‘yxatda yo‘q: o‘xshash OTT bir bosishda qo‘yiladi, boshqasi panelda tanlanadi
    const hammasi = (await ottlarRoyxati()).flatMap((h) => h.ott)
    const joysiz = !e && !tuzatish && a.band === 'talaba' && !hammasi.includes(a.place)
    const takliflar = joysiz ? oxshashOttlar(a.place, hammasi) : []
    const xorijiy = joysiz && /^\+(?!998)/.test(a.phone)
    const boshqaHisob = !!e && tg(a)?.id !== tg(e)?.id
    return {
      nom: a.name,
      matn: yig(
        `<b>${X(a.name)}</b>`,
        X(a.place ?? ''),
        q('Tug‘ilgan sanasi', nuqtali(a.birthDate)),
        '',
        a.checkReason ? X(qisqart(a.checkReason === ROYXATSIZ && !joysiz ? JOYI_TOGRI : a.checkReason, 400)) : false,
        takliflar.length > 0 && `Ro‘yxatdagi o‘xshashi: <b>${X(takliflar.join('; '))}</b>`,
        joysiz && !takliflar.length && 'O‘xshash nom topilmadi: o‘qish joyini panelda ro‘yxatdan tanlang.',
        xorijiy && 'Telefon raqami xorijiy: arizachi haqiqatan chet elda o‘qiyotgan bo‘lishi mumkin.',
        a.note ? X(qisqart(a.note, 400)) : false,
        q('Ariza bergan hisob', hisob(a)),
        ...(e ? ['', q('Amaldagi guvohnoma', [e.name, e.certNo].filter(Boolean).join(', ')), q('Uning hisobi', hisob(e)), ...farqMatni(ozgarishlar(e, a))] : []),
        boshqaHisob && '\n<b>Diqqat: Telegram hisoblari har xil.</b> “O‘sha odam” qarori guvohnomani boshqa hisobga o‘tkazadi, shuning uchun u faqat panelda, suratlarni solishtirib qabul qilinadi.',
        '',
        kutdi(a.createdAt),
      ),
      surat: tuzatish ? null : await suratOl(a.photo),
      amallar: tuzatish
        ? [...(boshqaHisob ? [] : [{ k: 'osha', t: 'Tasdiqlash' }]), { k: 'rad', t: 'Rad etish', rad: true }]
        : [
            ...(e && !boshqaHisob ? [{ k: 'osha', t: 'O‘sha odam', sora: 'Bu o‘sha odam: eski guvohnoma shu arizadagi ma’lumot bilan yangilansinmi? Raqami o‘zgarmaydi.' }] : []),
            ...takliflar.map((x) => ({ k: `j${hammasi.indexOf(x)}`, t: qisqart(x, 60).replace(' (davomi panelda)', ''), sora: `O‘qish joyi “${x}” deb yozilib, guvohnoma berilsinmi?` })),
            e ? { k: 'boshqa', t: 'Boshqa odam', sora: 'Bu boshqa odam: unga yangi raqamli guvohnoma berilsinmi?' } : { k: 'boshqa', t: joysiz ? 'Yozilganicha berish' : 'Guvohnoma berish', sora: `Yangi raqamli guvohnoma berilsinmi? O‘qish yoki ish joyi: ${a.place}.` },
            { k: 'rad', t: 'Rad etish', rad: true },
          ],
      sabablar: radSabablari(a.checkReason, { takror: !!e, joyTogri: !joysiz }),
      yol: HAMMASI('azolik', a.id),
      iz: izi([a.updatedAt, e?.updatedAt, e?.id, tg(a)?.id, tg(e ?? a)?.id, takliflar]),
    }
  },
  async bajar(id, amal, matn) {
    const n = raqam(id)
    if (id[0] === 'l') return amal === 'ha' ? sorovTasdiq(n) : amal === 'rad' ? sorovRad(n, matn) : NOTOGRI
    const j = /^j(\d{1,4})$/.exec(amal)
    if (j) {
      const ott = (await ottlarRoyxati()).flatMap((h) => h.ott)[Number(j[1])]
      const a = await (await db()).findByID({ collection: 'memberships', id: n, depth: 0, overrideAccess: true, disableErrors: true })
      if (!a || !ott) return NOTOGRI
      const r = await arizaJoyi(n, a.place, ott)
      return r.ok ? takrorQaror(n, 'boshqa') : r
    }
    return amal === 'osha' || amal === 'boshqa' ? takrorQaror(n, amal) : amal === 'rad' ? takrorQaror(n, 'rad', matn) : NOTOGRI
  },
}

const bosqich: StolBolimi = {
  k: 'bos',
  t: 'A’zolik bosqichi',
  qisqa: 'bosqich arizalari',
  admin: true,
  yol: '/boshqaruv/kiruvchi/bosqichlar',
  sabablar: ['So‘ralgan bosqich talabi hali bajarilmagan', 'Tadbirlarda qatnashganini tasdiqlovchi dalil yetarli emas', 'Amalga oshirilgan g‘oya yoki loyiha ko‘rsatilmagan'],
  navbat: () => royxat(sql`SELECT "id", ${AT('created_at')} FROM "level_requests" WHERE "status" = 'yangi' ORDER BY "created_at", "id"`),
  async karta(id) {
    const x = await (await db()).findByID({ collection: 'level-requests', id: raqam(id), ...ol, depth: 2 })
    if (!x || x.status !== 'yangi') return null
    const n = x.files?.length ?? 0
    return {
      nom: x.name,
      matn: yig(
        `<b>${X(x.name)}</b>`,
        X(x.place),
        '',
        q('Bosqichi', `${darajaNomi(x.from)} → ${darajaNomi(x.level)}`),
        x.leaderReview ? q('OTT yetakchisining javobi', x.leaderReview === 'ha' ? 'tasdiqladi' : `rad etdi${x.leaderNote ? `, sababi: ${x.leaderNote}` : ''}`) : false,
        '',
        X(qisqart(x.text, 450)),
        n > 0 && `Dalil fayllari: ${n} ta, ular panelda ochiladi`,
        '',
        kutdi(x.createdAt),
      ),
      surat: x.member && typeof x.member === 'object' ? await suratOl(x.member.photo) : null,
      amallar: [{ k: 'ha', t: 'Tasdiqlash' }, { k: 'rad', t: 'Rad etish', rad: true }],
      yol: HAMMASI('bosqichlar', x.id),
      iz: izi([x.level, x.text, x.leaderReview, x.leaderNote, n]),
    }
  },
  bajar: async (id, amal, matn) => (amal === 'ha' ? bosqichBer(raqam(id)) : amal === 'rad' ? bosqichRad(raqam(id), matn) : NOTOGRI),
}

const volontyor: StolBolimi = {
  k: 'vol',
  t: 'Volontyorlik',
  qisqa: 'volontyorlik arizalari',
  admin: false,
  yol: '/boshqaruv/kiruvchi/volontyorlik',
  navbat: () => royxat(sql`SELECT "id", ${AT('created_at')} FROM "volunteers" WHERE "status" = 'yangi' ORDER BY "created_at", "id"`),
  async karta(id) {
    const v = await (await db()).findByID({ collection: 'volunteers', id: raqam(id), ...ol })
    if (!v || v.status !== 'yangi') return null
    return {
      nom: v.name,
      matn: yig(`<b>${X(v.name)}</b>`, X(v.place), '', q('Tug‘ilgan sanasi', v.birthDate ? nuqtali(v.birthDate) : String(v.birthYear)), q('Hududi', v.region), q('Yo‘nalishlari', v.dirs), q('Bandlik vaqti', v.time), v.about ? `\n${X(qisqart(v.about, 450))}` : false, '', kutdi(v.createdAt)),
      surat: await suratOl(v.photo),
      amallar: [{ k: 'ha', t: 'Tasdiqlash' }, { k: 'rad', t: 'Rad etish', rad: true }],
      sabablar: volRadSabablari(v.region),
      yol: HAMMASI('volontyorlik', v.id),
      iz: izi(v.updatedAt),
    }
  },
  bajar: async (id, amal, matn) => (amal === 'ha' ? setInboxStatus('volunteers', raqam(id), 'qabul') : amal === 'rad' ? setInboxStatus('volunteers', raqam(id), 'rad', matn) : NOTOGRI),
}

const murojaat: StolBolimi = {
  k: 'mur',
  t: 'Murojaatlar',
  qisqa: 'murojaatlar',
  admin: false,
  yol: '/boshqaruv/kiruvchi/murojaatlar',
  navbat: () => royxat(sql`SELECT "id", ${AT('created_at')} FROM "appeals" WHERE "status" = 'yangi' OR ("status" = 'jarayonda' AND ("ijro" IS NULL OR "ijro" = 'natija' OR ("ijro" = 'yetakchida' AND "ijro_muddat" < ${bugunSana()}))) ORDER BY "created_at", "id"`),
  async karta(id) {
    const payload = await db()
    const a = await payload.findByID({ collection: 'appeals', id: raqam(id), ...ol })
    if (!a || a.status === 'yopildi') return null
    const natija = a.ijro === 'natija' ? (await payload.find({ collection: 'appeal-steps', where: { and: [{ appeal: { equals: a.id } }, { kind: { equals: 'natija' } }] }, sort: '-id', limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0] : null
    const kech = a.ijro === 'yetakchida'
    return {
      nom: `Murojaat № ${a.id}`,
      matn: yig(
        `<b>${X(a.name)}</b>`,
        `${APPEAL_TYPE[a.type]?.t ?? a.type}, № ${a.id}, ${sanaVaqt(a.createdAt)}`,
        '',
        X(qisqart(a.message, 2200)),
        !!a.file && 'Fayl biriktirilgan, u panelda ochiladi',
        '',
        kech && `Yetakchi ijrosida, muddati o‘tgan: ${nuqtali(a.ijroMuddat)}. ${X(a.ijroPlace ?? '')}`,
        natija ? `<b>Yetakchining natijasi${isNatija(a.ijroNatija) ? `: ${NATIJA[a.ijroNatija]}` : ''}</b>\n${X(qisqart(natija.text, 900))}` : false,
        !a.tgChat && 'Murojaatchining Telegrami yo‘q: javobni telefon yoki pochta orqali ham yetkazing',
        kutdi(a.createdAt),
      ),
      amallar: kech ? [] : [{ k: 'jv', t: natija ? 'Natijani qabul qilib, javob berish' : 'Javob berish', javob: true }],
      yol: HAMMASI('murojaatlar', a.id),
      iz: izi([a.message, a.status, a.ijro, natija?.id]),
    }
  },
  async bajar(id, amal, matn) {
    if (amal !== 'jv') return NOTOGRI
    const a = await (await db()).findByID({ collection: 'appeals', id: raqam(id), depth: 0, overrideAccess: true, disableErrors: true })
    if (!a) return { ok: false, message: 'Murojaat topilmadi.' }
    return a.ijro === 'natija' ? natijaniQabulQil(a.id, matn) : murojaatgaJavob(a.id, matn, true)
  },
}

const FAYL: Record<string, string> = { rasm: 'rasm', fayl: 'fayl', ovoz: 'ovozli xabar', video: 'video' }
const suhbat: StolBolimi = {
  k: 'suh',
  t: 'Telegram suhbatlari',
  qisqa: 'Telegram suhbatlari',
  admin: false,
  yol: '/boshqaruv/suhbatlar',
  korildi: async (id) => (await drizzle()).execute(sql`UPDATE "tg_chats" SET "unread" = 0 WHERE "id" = ${raqam(id)} AND "unread" > 0`),
  navbat: () => royxat(sql`SELECT "id", ${AT('kut_at')} FROM "tg_chats" WHERE "kut_at" IS NOT NULL AND "closed" IS NOT TRUE ORDER BY "kut_at", "id"`),
  async karta(id) {
    const payload = await db()
    const c = await payload.findByID({ collection: 'tg-chats', id: raqam(id), depth: 0, overrideAccess: true, disableErrors: true })
    if (!c?.kutAt || c.closed) return null
    const l = (await payload.find({ collection: 'tg-messages', where: { and: [{ chat: { equals: c.id } }, { dir: { not_equals: 'tizim' } }] }, sort: '-createdAt', limit: 8, depth: 0, pagination: false, overrideAccess: true })).docs.reverse()
    // Telegram xabari 4096 belgidan oshmaydi: eng yangi xabarlar sig‘guncha olinadi
    const sigdi: string[] = []
    for (const m of [...l].reverse()) {
      const x = `<b>${m.dir === 'in' ? 'U' : m.by && !m.by.startsWith('raqam:') ? 'Kengash' : 'Bot'}:</b> ${[m.fileKind ? `[${FAYL[m.fileKind]}, panelda ochiladi]` : '', X(qisqart(m.text, m.dir === 'in' ? 900 : 160))].filter(Boolean).join(' ')}`
      if (sigdi.join('\n').length + x.length > 3000) break
      sigdi.unshift(x)
    }
    const nom = c.name || (c.username ? `@${c.username}` : 'Telegram foydalanuvchisi')
    return {
      nom,
      matn: yig(
        `<b>${X(nom)}</b>${c.username ? `, @${X(c.username)}` : ''}`,
        c.blocked ? 'Foydalanuvchi botni to‘xtatgan: javob yetib bormaydi' : false,
        '',
        ...sigdi,
        '',
        kutdi(c.kutAt),
      ),
      amallar: [{ k: 'jv', t: 'Javob berish', javob: true }, { k: 'yet', t: 'Yetakchisiga yuborish', sora: 'Xabar odamning o‘z yoshlar yetakchisiga yuborilsinmi? Javobni yetakchi beradi.' }, { k: 'shart', t: 'Javob shart emas' }],
      yol: `/boshqaruv/suhbatlar?id=${c.id}`,
      iz: izi([c.kutAt, l.filter((m) => m.dir === 'in').at(-1)?.id]),
    }
  },
  async bajar(id, amal, matn) {
    if (amal === 'shart') return javobShartEmas(raqam(id))
    if (amal === 'yet') return yetakchigaYubor(raqam(id))
    if (amal !== 'jv') return NOTOGRI
    const fd = new FormData()
    fd.set('id', String(raqam(id)))
    fd.set('matn', matn)
    return javobYubor(fd)
  },
}

export const STOL_BOLIMLARI: StolBolimi[] = [yetakchi, tahrirlash, bosqich, volontyor, murojaat, suhbat]
export const stolBolimi = (k: string) => STOL_BOLIMLARI.find((b) => b.k === k) ?? null
export const xodimBolimlari = (u: Pick<User, 'role'>) => STOL_BOLIMLARI.filter((b) => !b.admin || u.role === 'admin')

export type Sonlar = Record<BolimK, number>
export async function stolSonlari(): Promise<Sonlar> {
  const l = await Promise.all(STOL_BOLIMLARI.map(async (b) => [b.k, (await b.navbat()).length] as const))
  return Object.fromEntries(l) as Sonlar
}

const HOLATI: Record<string, string> = { haqiqiy: 'amalda', muddati: 'muddati tugagan', bekor: 'bekor qilingan' }
/** Qidiruvda topilgan yozuv: faqat ko‘rish uchun. `tur` — y: yetakchi yoki koordinator, a: a’zo, v: volontyor, m: murojaat */
export async function topilmaKartasi(tur: string, id: number): Promise<Pick<Karta, 'matn' | 'surat' | 'yol'> | null> {
  const payload = await db()
  const guv = (x: { certNo?: string | null; status?: string | null; certRevokedAt?: string | null; certValidUntil?: string | null }) => q('Guvohnoma', x.certNo ? `${x.certNo}, ${HOLATI[guvohnomaHolati(x, bugunSana())]}` : 'berilmagan')
  if (tur === 'y') {
    const o = await payload.findByID({ collection: 'officers', id, ...ol })
    return o && { matn: yig(`<b>${X(o.name)}</b>`, X(toliqNom(o)), '', guv(o), q(lavozim(o.post).sana, nuqtali(o.appointedAt)), q('Amal qilish muddati', nuqtali(o.certValidUntil)), q('Kursi', o.course), q('Ta’lim yo‘nalishi', o.major), q('Telefoni', telefonKorinish(o.phone))), surat: await suratOl(o.photo), yol: HAMMASI('yetakchilar', id) }
  }
  if (tur === 'a') {
    const a = await payload.findByID({ collection: 'memberships', id, ...ol })
    return a && { matn: yig(`<b>${X(a.name)}</b>`, X(a.place ?? ''), '', guv(a), q('Bosqichi', darajaNomi(a.level)), q('Tug‘ilgan sanasi', nuqtali(a.birthDate)), q('Hududi', a.region), q('Telefoni', telefonKorinish(a.phone)), q('A’zo bo‘lgan sanasi', nuqtali(a.certIssuedAt))), surat: await suratOl(a.photo), yol: HAMMASI('azolik', id) }
  }
  if (tur === 'v') {
    const v = await payload.findByID({ collection: 'volunteers', id, ...ol })
    return v && { matn: yig(`<b>${X(v.name)}</b>`, X(v.place), '', guv(v), q('Yo‘nalishi', v.direction || v.dirs), q('Hududi', v.region), q('Telefoni', telefonKorinish(v.phone))), surat: await suratOl(v.photo), yol: HAMMASI('volontyorlik', id) }
  }
  const m = await payload.findByID({ collection: 'appeals', id, depth: 0, overrideAccess: true, disableErrors: true })
  return m && { matn: yig(`<b>${X(m.name)}</b>`, `${APPEAL_TYPE[m.type]?.t ?? m.type}, № ${m.id}, ${sanaVaqt(m.createdAt)}`, q('Holati', m.status === 'yopildi' ? 'yopilgan' : m.status === 'jarayonda' ? 'ko‘rib chiqilmoqda' : 'yangi'), '', X(qisqart(m.message, 2500))), surat: null, yol: HAMMASI('murojaatlar', id) }
}
