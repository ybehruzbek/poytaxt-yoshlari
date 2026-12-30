import type { Metadata } from 'next'
import Link from 'next/link'

import { Belgi } from '@/components/ilova/Belgi'
import { Eshik } from '@/components/ilova/Eshik'
import { Pastki, Qator } from '@/components/ilova/Qismlar'
import { TgFayl } from '@/components/telegram/TgFayl'
import type { Locale } from '@/i18n/config'
import { YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { nuqtali } from '@/lib/guvohnoma/muddat'
import { ilovaOdami } from '@/lib/ilova'

import '@/components/telegram/telegram.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { absolute: 'Yoshlar ittifoqi' }, robots: { index: false, follow: false }, referrer: 'no-referrer' }

/** Botning bosh sahifasi: yangi odamga guvohnoma va tanlovlar, a’zo va koordinatorga o‘z ishlari. Yetakchi o‘z kabinetidan boshlaydi */
export default async function Ilova(props: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await props.params
  const L = (h: string) => `/${locale}${h}`
  const { bot, chat, m, yetakchi } = await ilovaOdami()
  if (!chat) return <div className="il"><Eshik bot={bot} /></div>
  const ism = chat.name?.trim().split(/\s+/)[0] ?? ''
  const azo = m?.amal.azo
  const rahbar = m?.amal.rahbar
  const koord = rahbar && YETAKCHI_KORADI.includes(rahbar.post) ? rahbar : null

  if (!azo && !rahbar && !m?.amal.vol)
    return (
      <div className="il is-yangi">
        <h1>{m?.ochiq ? 'Arizangiz ko‘rib chiqilmoqda' : <>Bu guvohnoma Sizniki bo‘lishi mumkin</>}</h1>
        <p className="il-izoh">{m?.ochiq ? 'Natija shu suhbatga keladi. Qayta yuborish shart emas.' : 'O‘qiysizmi, ishlaysizmi yoki xizmat qilasizmi: 14 yoshdan 30 yoshgacha har bir yosh a’zo bo‘la oladi. Bepul.'}</p>
        <div className="il-karta">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/bot/guvohnoma.webp" width={1000} height={631} alt="A’zolik guvohnomasi namunasi" />
          <b style={{ top: '30.8%' }}>FAMILIYANGIZ</b>
          <b style={{ top: '42.4%' }}>{(ism && /^[\p{Script=Latin}‘’' -]{2,18}$/u.test(ism) ? ism : 'Ismingiz').toLocaleUpperCase('uz')}</b>
        </div>
        {!m?.ochiq && (
          <ul className="il-kim" aria-label="Kimlar a’zo bo‘la oladi">
            {['Maktab o‘quvchilari', 'Texnikum va kollej', 'Talabalar', 'Korxona va tashkilot xodimlari', 'Harbiy xizmatchi va kursantlar'].map((x) => <li key={x}>{x}</li>)}
          </ul>
        )}
        <ul className="il-l">
          {!!m?.ochiq && <Qator b="ariza" t="Arizalarim" qiymat={`${m.ochiq} ta ko‘rilmoqda`} href={L('/kabinet/arizalarim')} />}
          <Qator b="yetakchi" t="Yoshlar yetakchisiman" izoh="Oliy ta’lim tashkilotida saylanganman" href={L('/boglanish/yetakchi-guvohnomasi')} />
          <Qator b="koordinator" t="Koordinatorman" izoh="Fakultet yoki yo‘nalish bo‘yicha" href={L('/boglanish/yetakchi-guvohnomasi')} />
          <Qator b="volontyor" t="Volontyor bo‘laman" href={L('/faoliyat/volontyorlik')} />
          <Qator b="xat" t="Murojaat yuboraman" href={L('/ilova/murojaat')} />
        </ul>
        {!m?.azoKutmoqda && <div className="il-pastda"><Link className="il-tug" href={L('/boglanish/azo-bolish')} prefetch={false}>A’zo bo‘lish</Link></div>}
      </div>
    )

  const guv = azo ?? rahbar ?? m!.amal.vol!
  const asos = `/api/guvohnoma/${guv.certToken}`
  const qoldi = Math.max(0, 5 - m!.yillikTadbir)
  const tadbir = m!.tadbirlar[0]
  return (
    <div className="il">
      <a className="il-karta" href={L('/kabinet/guvohnomalarim')}>
        {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
        <img src={`${asos}/old.webp?v=${encodeURIComponent(guv.updatedAt)}`} width={1712} height={1080} alt={`Guvohnoma, ${guv.certNo}`} />
      </a>
      <div className="il-uch">
        <a href={`${asos}/guvohnoma.pdf?yuklash`} download><Belgi n="yukla" />Yuklab olish</a>
        <Link href={L('/kabinet/qr-sahifam')} prefetch={false}><Belgi n="qr" />QR sahifam</Link>
        <Link href={L('/kabinet/malumotlarim')} prefetch={false}><Belgi n="odam" />{guv.photo ? 'Suratim' : 'Surat qo‘shish'}</Link>
      </div>
      {koord && (
        <section className="il-k">
          <h2>{koord.unit || koord.direction || koord.faculty || 'Koordinatorlik'}</h2>
          <p className="il-izoh">Koordinator, {koord.certNo}. Vakolat {nuqtali(koord.certValidUntil)} gacha</p>
          {!azo && <Link className="il-tug is-kichik" href={L('/boglanish/azo-bolish')} prefetch={false}>A’zolik guvohnomasini ham olish</Link>}
        </section>
      )}
      {azo && m!.keyingi && (
        <section className="il-k">
          <h2>{azo.level === 'azo' && qoldi ? `“${m!.keyingi.t}” bosqichigacha ${qoldi} ta tadbir` : `Keyingi bosqich: ${m!.keyingi.t}`}</h2>
          {azo.level === 'azo' && <div className="il-yol" role="img" aria-label={`5 ta tadbirdan ${Math.min(5, m!.yillikTadbir)} tasi tasdiqlangan`}>{Array.from({ length: 5 }, (_, i) => <i key={i} className={i < m!.yillikTadbir ? 'on' : undefined} />)}</div>}
          <p className="il-izoh">{tadbir ? `Eng yaqini: ${nuqtali(tadbir.date)}, ${tadbir.title}` : m!.keyingi.d}</p>
        </section>
      )}
      <ul className="il-l">
        {yetakchi && (
          <Qator
            t={yetakchi.ism}
            izoh="Yoshlar yetakchingiz"
            qiymat="Yozish"
            href={`${bot}?start=yetakchim`}
            // eslint-disable-next-line @next/next/no-img-element
            rasm={<span className="il-av">{yetakchi.surat ? <img src={yetakchi.surat} alt="" /> : [...yetakchi.ism][0]}</span>}
          />
        )}
        <Qator b="ariza" t="Arizalarim" qiymat={m!.ochiq ? `${m!.ochiq} ta ko‘rilmoqda` : undefined} href={L('/kabinet/arizalarim')} />
        <Qator b="karta" t="Yutuqlarim va portfolio" qiymat={m!.yutuqlar.length ? String(m!.yutuqlar.length) : undefined} href={L('/kabinet/yutuqlarim')} />
        {!m!.amal.vol && !m!.volKutmoqda && <Qator b="volontyor" t="Volontyor bo‘laman" href={L('/faoliyat/volontyorlik')} />}
      </ul>
      <Pastki L={L} joriy="/ilova" />
      <TgFayl />
    </div>
  )
}
