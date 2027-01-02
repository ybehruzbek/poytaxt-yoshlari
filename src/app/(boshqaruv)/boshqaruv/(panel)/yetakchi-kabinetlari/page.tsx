import { ElonFayl } from '@/components/yetakchi/ElonFayl'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { Top } from '@/components/boshqaruv/Shell'
import { Varaqlar } from '@/components/boshqaruv/Varaqlar'
import { YetakchiSorov } from '@/components/boshqaruv/YetakchiSorov'
import { getPayloadClient, requireUser } from '@/lib/boshqaruv/auth'
import type { Farq } from '@/lib/yetakchi/malumot'
import { mavzuNomi, xabarlar } from '@/lib/yetakchi/suhbat'
import type { LeaderRequest } from '@/payload-types'

export const metadata = { title: 'Yetakchi kabinetlari' }

const TUR: Record<LeaderRequest['kind'], string> = { sahifa: 'Saytdagi sahifasini yangiladi', biriktirish: 'Saytdagi sahifani biriktirish', yetakchi: 'Yetakchining ma’lumoti', koordinator: 'Koordinatorning ma’lumoti', chiqarish: 'Tarkibdan chiqarish' }
const SAVOL: Partial<Record<LeaderRequest['kind'], string>> = {
  biriktirish: 'Saytdagi sahifa shu yetakchi nomiga o‘tadi. Sahifada shu odamning o‘zi turgan bo‘lsa, surati va ma’lumoti saqlanadi. Boshqa odam turgan bo‘lsa, uning surati va ma’lumoti olinadi, nusxasi jurnalda qoladi.',
  chiqarish: 'Guvohnoma bekor qilinadi va egasiga xabar boradi.',
}
const BIRDAN = 50
const BOLIM = [['', 'So‘rovlar'], ['jurnal', 'O‘zgarishlar jurnali'], ['yozishma', 'Yozishma va murojaatlar'], ['elon', 'E’lonlar']] as const
const HOLAT: Record<string, string> = { yangi: 'Javob kutmoqda', jarayonda: 'Ko‘rib chiqilmoqda', kengashda: 'Kengashga uzatilgan', yopildi: 'Hal qilindi' }
const sana = (s: string) => new Date(s).toLocaleString('ru-RU', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const Farqlar = ({ d }: { d: unknown }) => (
  <dl className="yks__f">
    {((Array.isArray(d) ? d : []) as Farq[]).filter((x) => x.k !== 'avvalgi').map((x) => (
      <div key={x.k}><dt>{x.t}</dt><dd>{x.eski && <s>{x.eski}</s>} <b>{x.yangi || 'olib tashlandi'}</b></dd></div>
    ))}
  </dl>
)

/** Yetakchi kabinetlari nazorati: tasdiq kutayotgan so‘rovlar, jurnal, yozishmalar va e’lonlar. Faqat administrator */
export default async function YetakchiKabinetlari({ searchParams }: { searchParams: Promise<{ bolim?: string; id?: string; sahifa?: string }> }) {
  const user = await requireUser()
  if (user.role !== 'admin') redirect('/boshqaruv')
  const sp = await searchParams
  const { bolim = '', id } = sp
  const b = BOLIM.some(([k]) => k === bolim) ? bolim : ''
  const payload = await getPayloadClient()
  const sahifa = Math.max(1, Number.parseInt(sp.sahifa ?? '1', 10) || 1)
  const o = { limit: BIRDAN, page: sahifa, overrideAccess: true } as const
  // kutayotgan so‘rovlarning eskisi birinchi turadi: navbat ko‘payganda ham e’tibordan chetda qolmaydi
  const sr = b === '' || b === 'jurnal' ? await payload.find({ collection: 'leader-requests', where: { status: b ? { not_equals: 'kutmoqda' } : { equals: 'kutmoqda' } }, depth: 1, sort: b ? '-createdAt' : 'createdAt', ...o }) : null
  const sh = b === 'yozishma' ? await payload.find({ collection: 'leader-threads', depth: 1, sort: '-lastAt', ...o }) : null
  const el = b === 'elon' ? await payload.find({ collection: 'leader-posts', depth: 0, sort: '-createdAt', ...o }) : null
  const [sorovlar, suhbat, elon] = [sr?.docs ?? [], sh?.docs ?? [], el?.docs ?? []]
  const r = (sr ?? sh ?? el)!
  const ochiq = b === 'yozishma' && Number(id) ? await payload.findByID({ collection: 'leader-threads', id: Number(id), depth: 1, overrideAccess: true, disableErrors: true }) : null
  // yozishma maxfiy: kim ochgani server jurnalida qoladi
  if (ochiq) payload.logger.info(`[yetakchi-kabineti] yozishma ko‘rildi: xodim #${user.id}, suhbat #${ochiq.id}`)
  return (
    <>
      <Top title="Yetakchi kabinetlari" crumbs={[{ t: 'Odamlar va tashkilotlar' }, { t: 'Yetakchi kabinetlari' }]} />
      <div className="content yks">
        <nav className="yks__n" aria-label="Bo‘limlar">
          {BOLIM.map(([k, t]) => <Link key={k} className={`btn btn-sm ${b === k ? 'btn-primary' : 'btn-ghost'}`} aria-current={b === k ? 'page' : undefined} href={`/boshqaruv/yetakchi-kabinetlari${k ? `?bolim=${k}` : ''}`}>{t}</Link>)}
        </nav>
        {sorovlar.map((s) => (
          <article key={s.id} className="card yks__k">
            <h2>{TUR[s.kind]}: {s.targetName}</h2>
            <p>{s.place}. {s.egasi ? 'Koordinatorning o‘zi so‘ragan' : `Yetakchi: ${s.leader && typeof s.leader === 'object' ? s.leader.name : ''}`}, {sana(s.createdAt)}</p>
            <Farqlar d={s.data} />
            {s.photo && <p><a href={`/api/membership-photos/file/${typeof s.photo === 'object' ? s.photo.filename : ''}`} target="_blank" rel="noopener noreferrer">{s.status === 'bajarildi' ? 'Avvalgi suratni ko‘rish' : 'Yangi suratni ko‘rish'}</a></p>}
            {s.note && <p>Izohi: {s.note}</p>}
            {s.status === 'kutmoqda' ? <YetakchiSorov id={s.id} savol={SAVOL[s.kind] ?? 'Ma’lumot almashadi va yangilangan guvohnoma egasining Telegramiga yuboriladi.'} /> : <p>{s.status === 'yetakchida' ? 'Yetakchi javobini kutmoqda' : s.status === 'bajarildi' ? (s.egasi ? 'Yetakchi tasdiqlagan' : 'Yetakchi o‘zi o‘zgartirgan') : s.status === 'qabul' ? `Tasdiqlagan: ${s.decidedBy}` : `Rad etgan: ${s.decidedBy}. Sababi: ${s.answer}`}</p>}
          </article>
        ))}
        {(b === '' || b === 'jurnal') && !sorovlar.length && <div className="card empty-state">{b ? 'Hali o‘zgarish yo‘q.' : 'Tasdiq kutayotgan so‘rov yo‘q.'}</div>}
        {ochiq && (
          <article className="card yks__k">
            <h2>{ochiq.kind === 'murojaat' ? mavzuNomi(ochiq.topic) : 'Yozishma'}: {ochiq.name}</h2>
            <p>{ochiq.place}, {HOLAT[ochiq.status]}</p>
            <ul className="yks__x">
              {(await xabarlar(ochiq.id)).map((x) => <li key={x.id}><b>{x.dir === 'azo' ? 'A’zo' : x.dir === 'yetakchi' ? 'Yetakchi' : 'Tizim'}</b> <time>{sana(x.createdAt)}</time><p>{x.text}</p>{x.fileKind && <a href={`/api/yetakchi/fayl/${x.id}`} target="_blank" rel="noopener noreferrer">{x.fileName || 'Fayl'}</a>}</li>)}
            </ul>
          </article>
        )}
        {b === 'yozishma' && (
          <div className="card yks__k">
            <p>Yozishmalar shaxsiy. Faqat shikoyat yoki tekshiruv zarur bo‘lganda oching: har ochilgani jurnalga yoziladi.</p>
            <ul className="yks__l">
              {suhbat.map((t) => <li key={t.id}><Link href={`/boshqaruv/yetakchi-kabinetlari?bolim=yozishma&id=${t.id}`}>{t.kind === 'murojaat' ? mavzuNomi(t.topic) : 'Yozishma'}: {t.name}</Link><span>{t.place}</span><span>{t.kind === 'murojaat' ? HOLAT[t.status] : ''} {sana(t.lastAt ?? t.createdAt)}</span></li>)}
            </ul>
            {!suhbat.length && <p>Hali yozishma yo‘q.</p>}
          </div>
        )}
        {elon.map((e) => <article key={e.id} className="card yks__k"><h2>{e.place}</h2><p>{e.leaderName}, {sana(e.createdAt)}. Yetkazildi: {e.sent} / {e.total}</p>{e.fileId && <ElonFayl id={e.id} tur={e.fileKind} nom={e.fileName} />}{e.text && <p className="yks__m">{e.text}</p>}</article>)}
        {b === 'elon' && !elon.length && <div className="card empty-state">Hali e’lon yuborilmagan.</div>}
        <Varaqlar sahifa={r.page ?? 1} sahifalar={r.totalPages} jami={r.totalDocs} birdan={BIRDAN} href={(n) => `/boshqaruv/yetakchi-kabinetlari?${new URLSearchParams({ ...(b && { bolim: b }), ...(n > 1 && { sahifa: String(n) }) })}`} />
      </div>
    </>
  )
}
