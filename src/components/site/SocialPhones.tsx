/* eslint-disable @next/next/no-img-element -- tarmoqlar sahifalarining skrinşotlari */
import { NET_LABEL, NETS, type Net } from '@/lib/socials'
import { getSocials } from '@/lib/socials-server'

/*
 * "Bizni kuzatib boring" bölimi: ijtimoiy tarmoqlar iPhone körinişida.
 * Havolalar admin paneldan (Sayt sozlamalari → Ijtimoiy tarmoqlar).
 * Telefon ičida — har bir sahifaning ASL skrinşoti (yasalgan illyustratsiya emas).
 */

export { Arrow, Icon, Svg } from './SocialIcon'
import { Arrow, Svg } from './SocialIcon'

/**
 * Har bir tarmoqning ASL sahifasidan olingan skrinşot (public/img/socials/{tarmoq}.webp, telefon eni 390 px).
 * Yangilaş: sahifani telefon enida oçib skrinşot oling va şu faylni almaştiring.
 * dark — ekran töq (holat satri oq yoziladi).
 */
const PHONES: Record<Net, { aria: string; dark: boolean }> = {
  telegram: { aria: 'Kengashning Telegram kanali', dark: true },
  instagram: { aria: 'Kengashning Instagram sahifasi', dark: true },
  facebook: { aria: 'Kengashning Facebook sahifasi', dark: false },
  youtube: { aria: 'Kengashning YouTube kanali', dark: true },
}

export async function SocialPhones() {
  const socials = await getSocials()
  const nets = NETS.filter((n) => socials[n])
  if (!nets.length) return null
  return (
    <section className="sec sp" id="ijtimoiy-tarmoqlar">
      <div className="wrap">
        <div className="sec-head sp-head">
          <h2 className="h2">
            Ijtimoiy <span>tarmoqlar</span>
          </h2>
          <p className="body4">
            Kengashning rasmiy sahifalari: yangiliklar, e’lonlar va tadbirlar haqida xabarlar.
          </p>
        </div>
        <div className="sp-phones">
          {nets.map((net) => {
            const { aria, dark } = PHONES[net]
            return (
              <a
                key={net}
                href={socials[net]}
                target="_blank"
                rel="noopener noreferrer"
                className={`sp-phone sp-phone-${net}`}
                aria-label={`${aria} (yangi oynada ochiladi)`}
              >
                <span className={`ph ph-${dark ? 'dark' : 'light'}`} aria-hidden="true">
                  <span className="ph-island" />
                  <span className="ph-status">
                    <b>9:41</b>
                    <i />
                  </span>
                  <span className="ph-scr ph-shot">
                    <img
                      src={`/img/socials/${net}.webp`}
                      alt=""
                      loading="lazy"
                      width={390}
                      height={844}
                    />
                  </span>
                </span>
                <span className="sp-phone-label">
                  <Svg net={net} />
                  {NET_LABEL[net]}
                  <span className="sp-phone-go">
                    <Arrow />
                  </span>
                </span>
              </a>
            )
          })}
        </div>
      </div>
    </section>
  )
}
