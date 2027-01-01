import Link from 'next/link'

import { bosqichArizalari, yuqoriBosqichlar } from '@/lib/guvohnoma/bosqich'
import { darajaNomi } from '@/lib/guvohnoma/daraja'
import { nuqtali } from '@/lib/guvohnoma/muddat'
import { yangiEgasi } from '@/lib/kabinet/sessiya'
import type { Membership } from '@/payload-types'

import { BosqichAriza } from './BosqichAriza'

/** A’zo sahifasida: ko‘rib chiqilayotgan ariza holati yoki yangi ariza shakli */
export async function BosqichHolati({ token, m }: { token: string; m: Membership }) {
  const keyingi = yuqoriBosqichlar(m.level)
  const [a] = await bosqichArizalari(m.id)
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
  if (!ochiq && !keyingi.length) return null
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
          {a?.status === 'rad' && (
            <p className="gv-xabar is-xato">
              “{darajaNomi(a.level)}” bosqichiga avvalgi arizangiz rad etilgan. Sababi: {a.reason}
            </p>
          )}
          <BosqichAriza token={token} tasdiqKerak={!(await yangiEgasi(typeof m.tgChat === 'object' ? m.tgChat?.id : m.tgChat))} berilgan={nuqtali(m.certIssuedAt)} bosqichlar={keyingi.map(({ v, t, d }) => ({ v, t, d }))} />
        </>
      )}
    </div>
  )
}
