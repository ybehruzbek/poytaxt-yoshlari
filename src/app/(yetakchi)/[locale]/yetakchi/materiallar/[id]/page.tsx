import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'

import { Korinish } from '@/components/material/Shakl'
import { Tarix } from '@/components/material/Tarix'
import { MaterialTahrir, QaytarOl, TuzatishSorovi } from '@/components/yetakchi/Material'
import { Bosh, soat, vaqt } from '@/components/yetakchi/Qism'
import { amaldagi } from '@/lib/guvohnoma/rahbar'
import { materialYoqilgan } from '@/lib/material/yoqilgan'
import { sessiyaEgasi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { saytHavolasi } from '@/lib/material/havola'
import { korishlar } from '@/lib/material/korish'
import { idOl, materialTop, mazmunOl, tarix } from '@/lib/material/oqim'
import { bahoTogri, HOLATLAR, MEZONLAR, tahrirlanadi, type Tur, turi } from '@/lib/material/tur'
import { son } from '@/lib/tgchat/xodim-matn'

export const metadata: Metadata = { title: 'Material' }

export default async function MaterialSahifa(props: { params: Promise<{ locale: string; id: string }> }) {
  const [{ locale, id }, y] = await Promise.all([props.params, sessiyaEgasi()])
  if (!y) return null
  if (!(await materialYoqilgan())) notFound()
  const A = `/${locale}/yetakchi`
  const m = await materialTop(Number(id))
  if (!m || m.place !== y.place) return <><Bosh t="Material" /><p className="yk-k">Material topilmadi.</p></>
  const l = await tarix(m.id)
  const izoh = l.find((x) => x.side === 'matbuot' && x.note)
  const havola = await saytHavolasi(m)
  const kalit = idOl(m.news) ? `news:${idOl(m.news)}` : idOl(m.album) ? `albums:${idOl(m.album)}` : `videos:${idOl(m.videoDoc)}`
  const k = m.status === 'elon' ? ((await korishlar([kalit])).get(kalit) ?? 0) : null
  const x = mazmunOl(m)
  return (
    <>
      <Bosh t={turi(m.kind).t} izoh={m.title || 'Yangi qoralama'}>
        <span className={`yk-n ${HOLATLAR[m.status][1]}`}>{HOLATLAR[m.status][0]}</span>
        <Link className="yk-t is-oq is-kich" href={`${A}/materiallar`}>Hamma materiallar</Link>
      </Bosh>
      {m.status === 'qaytarildi' && izoh && <p className="yk-xato"><b>Matbuot xizmati izohi:</b> {izoh.note}</p>}
      {m.status === 'rad' && izoh && <p className="yk-xato"><b>Rad etish sababi:</b> {izoh.note}</p>}
      {tahrirlanadi(m.status) ? (
        <MaterialTahrir key={m.status} id={m.id} tur={m.kind as Tur} asl={x} org={m.place} asos={A} yetakchi={amaldagi(y)} ochiriladi={m.status === 'qoralama' && !m.firstSentAt && (amaldagi(y) || idOl(m.createdBy) === y.id)} />
      ) : (
        <div className="mt-gr">
          <section className="yk-k"><Korinish tur={m.kind as Tur} m={x} org={m.place} /></section>
          <aside className="mt-yon">
            {(m.status === 'navbatda' || m.status === 'korilmoqda') && (
              <section className="yk-k">
                <h2>{m.status === 'navbatda' ? 'Navbatda turibdi' : 'Ko‘rib chiqilmoqda'}</h2>
                {m.dueAt && <p>Javob berish muddati: {vaqt(m.dueAt)}, {soat(m.dueAt)}</p>}
                {m.status === 'navbatda' && amaldagi(y) && <QaytarOl id={m.id} />}
              </section>
            )}
            {m.status === 'rejada' && m.scheduledAt && <section className="yk-k"><h2>Vaqti belgilangan</h2><p>{vaqt(m.scheduledAt)}, soat {soat(m.scheduledAt)} da e’lon qilinadi.</p></section>}
            {m.status === 'elon' && (
              <section className="yk-k">
                <h2>Saytda</h2>
                <p><b className="mt-katta">{son(k ?? 0)}</b> ko‘rish</p>
                {havola && <a className="yk-t" href={havola} target="_blank" rel="noopener noreferrer">Saytda ochish</a>}
              </section>
            )}
            {m.quality != null && bahoTogri(m.scores) && ['elon', 'olindi', 'rejada'].includes(m.status) && (
              <section className="yk-k">
                <h2>Sifat bahosi: {m.quality}</h2>
                <ul className="mt-baho">{MEZONLAR.map((z) => <li key={z.k}><span>{z.t}</span><b>{(m.scores as Record<string, number>)[z.k]} / 5</b></li>)}</ul>
              </section>
            )}
            {m.status === 'elon' && <section className="yk-k"><TuzatishSorovi id={m.id} /></section>}
          </aside>
        </div>
      )}
      <section className="yk-k"><h2>Tarixi</h2><Tarix l={l} /></section>
    </>
  )
}
