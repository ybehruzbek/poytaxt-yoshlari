import type { Metadata } from 'next'

import { ElonForma } from '@/components/yetakchi/Elon'
import { ElonFayl } from '@/components/yetakchi/ElonFayl'
import { Bosh, vaqt } from '@/components/yetakchi/Qism'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { elonOluvchilar, yetakchiChati } from '@/lib/yetakchi/azolar'
import { bugunYuborilgan, ELON_FAYL_MAX, ELON_KUNIGA, ELON_MAX, elonlar } from '@/lib/yetakchi/elon'

export const metadata: Metadata = { title: 'E’lon yuborish' }

export default async function Elon() {
  const y = await sessiyaYetakchisi()
  if (!y) return null
  const [l, o] = await Promise.all([elonlar(y), elonOluvchilar(y.place, yetakchiChati(y))])
  return (
    <>
      <Bosh t="E’lon yuborish" izoh="Hamma a’zo va koordinatorlaringizga Telegram bot orqali bitta xabar, rasm, video yoki hujjat. Kuniga uch martagacha" />
      <section className="yk-k"><ElonForma soni={o.length} max={ELON_MAX} faylMax={ELON_FAYL_MAX} bugun={bugunYuborilgan(l) >= ELON_KUNIGA} /></section>
      {l.length > 0 && (
        <section className="yk-k">
          <h2>Yuborilgan e’lonlar</h2>
          <ul className="yk-elonlar">
            {l.map((e) => (
              <li key={e.id}>{e.fileId && <ElonFayl id={e.id} tur={e.fileKind} nom={e.fileName} />}{e.text && <p>{e.text}</p>}<span>{vaqt(e.createdAt)}. {e.status === 'ketmoqda' ? `Yuborilmoqda: ${e.sent ?? 0} / ${e.total ?? 0}` : `${e.sent ?? 0} kishiga yetkazildi`}</span></li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
