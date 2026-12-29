import type { Metadata } from 'next'
import Link from 'next/link'

import { Bosh, Rasm, vaqt } from '@/components/yetakchi/Qism'
import { MUROJAAT_HOLATI } from '@/components/yetakchi/Xabarlar'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { suhbatlar } from '@/lib/yetakchi/suhbat'
import type { LeaderThread } from '@/payload-types'

export const metadata: Metadata = { title: 'Murojaatlar' }

export default async function Murojaatlar(props: { params: Promise<{ locale: string }>; searchParams: Promise<{ holat?: string }> }) {
  const [{ locale }, { holat }, y] = await Promise.all([props.params, props.searchParams, sessiyaYetakchisi()])
  if (!y) return null
  const A = `/${locale}/yetakchi/murojaatlar`
  const hammasi = await suhbatlar(y, 'murojaat', undefined, 500)
  const h = holat && holat in MUROJAAT_HOLATI ? (holat as LeaderThread['status']) : null
  const l = h ? hammasi.filter((x) => x.holat === h) : hammasi
  return (
    <>
      <Bosh t="Murojaatlar" izoh="A’zolaringiz Telegram botda Sizga yuborgan ariza, taklif va shikoyatlar" />
      <nav className="yk-chip" aria-label="Holati">
        <Link href={A} aria-current={h ? undefined : 'page'}>Hammasi {hammasi.length}</Link>
        {(Object.keys(MUROJAAT_HOLATI) as LeaderThread['status'][]).map((k) => (
          <Link key={k} href={`${A}?holat=${k}`} aria-current={h === k ? 'page' : undefined}>{MUROJAAT_HOLATI[k][0]} {hammasi.filter((x) => x.holat === k).length}</Link>
        ))}
      </nav>
      {l.length ? (
        <ul className="yk-mur">
          {l.map((x) => (
            <li key={x.id} className="yk-k">
              <Rasm src={x.surat ? `/api/yetakchi/azo/${x.azo}` : ''} ism={x.ism} k={44} />
              <div>
                <b>{x.ism}</b>
                <span>{x.mavzu}, {vaqt(x.vaqt)}</span>
                <p>{x.oxirgi}</p>
              </div>
              <span className={`yk-n ${MUROJAAT_HOLATI[x.holat][1]}`}>{MUROJAAT_HOLATI[x.holat][0]}</span>
              <Link className="yk-t is-kich" href={`${A}/${x.id}`}>{x.holat === 'yangi' ? 'Javob berish' : 'Ochish'}</Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="yk-k">Bu yerda hozircha murojaat yo‘q. A’zolar murojaatni botdagi /yetakchim buyrug‘i orqali yuboradi.</p>
      )}
    </>
  )
}
