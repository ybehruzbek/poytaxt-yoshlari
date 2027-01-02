import Link from 'next/link'

import { bosqichArizalari, yuqoriBosqichlar } from '@/lib/guvohnoma/bosqich'
import { bosqichHolat, FAOL_TADBIR } from '@/lib/guvohnoma/bosqich-ruxsat'
import { BOSQICH_YOPIQ, darajaNomi, RAHBARGA_BOSQICH } from '@/lib/guvohnoma/daraja'
import { nuqtali } from '@/lib/guvohnoma/muddat'
import { yangiEgasi } from '@/lib/kabinet/sessiya'
import type { Membership } from '@/payload-types'

import { BosqichAriza } from './BosqichAriza'

/** A’zo sahifasida: ko‘rib chiqilayotgan ariza, Kengash ochgan ariza shakli yoki keyingi bosqich sharti. Koordinatorga bosqich berilmaydi */
export async function BosqichHolati({ token, m }: { token: string; m: Membership }) {
  const [keyingi] = yuqoriBosqichlar(m.level)
  const [[a], h] = await Promise.all([bosqichArizalari(m.id), bosqichHolat(m.id)])
  const ochiq = a && (a.status === 'yangi' || a.status === 'tavsiya')
  if (a?.status === 'anketa')
    return (
      <div className="gv-qosh">
        <p className="gv-holat">
          <b>Arizangiz ma’qullandi</b>
          <span>“{darajaNomi(a.level)}” bosqichi</span>
        </p>
        <p>Guvohnomani olish uchun anketani to‘ldiring.</p>
        <Link className="btn btn-primary" href="/uz/kabinet/anketa">
          Anketani to‘ldirish
        </Link>
      </div>
    )
  if (!ochiq && !keyingi && !h.rahbar) return null
  return (
    <div className="gv-qosh">
      {ochiq ? (
        <>
          <p className="gv-holat">
            <b>Ko‘rib chiqilmoqda</b>
            <span>“{darajaNomi(a.level)}” bosqichiga ariza</span>
          </p>
          <p>{a.status === 'tavsiya' ? 'Arizangizni hozir oliy ta’lim tashkilotingizning yoshlar yetakchisi ko‘rib chiqmoqda, so‘ng Kengash qaror qabul qiladi.' : 'Arizangizni Kengash ko‘rib chiqmoqda.'} Natija Telegramingizga keladi.</p>
        </>
      ) : (
        <>
          {!h.rahbar && a?.status === 'rad' && (
            <p className="gv-xabar is-xato">
              “{darajaNomi(a.level)}” bosqichiga avvalgi arizangiz rad etilgan. Sababi: {a.reason}
            </p>
          )}
          {h.rahbar ? (
            <>
              <p className="gv-holat">
                <b>A’zolik bosqichi</b>
                <span>Sizga shart emas</span>
              </p>
              <p>{RAHBARGA_BOSQICH}</p>
            </>
          ) : h.ruxsat ? (
            <BosqichAriza token={token} tasdiqKerak={!(await yangiEgasi(typeof m.tgChat === 'object' ? m.tgChat?.id : m.tgChat))} nomi={darajaNomi(h.ruxsat)} shart={keyingi.d} gacha={nuqtali(h.gacha)} />
          ) : (
            <>
              <p className="gv-holat">
                <b>Keyingi bosqich: {keyingi.t}</b>
                {keyingi.v === 'faol' && <span>{FAOL_TADBIR} ta tadbirdan {Math.min(FAOL_TADBIR, h.tadbir)} tasi tasdiqlangan</span>}
              </p>
              <p>{keyingi.d}</p>
              <p>{BOSQICH_YOPIQ}</p>
            </>
          )}
        </>
      )}
    </div>
  )
}
