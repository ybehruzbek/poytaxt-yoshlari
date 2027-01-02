import localFont from 'next/font/local'

/**
 * Panel va kabinetlar shrifti: Golos Text (OFL). O‘zimizda turadi, chunki Google beradigan qisqartirilgan nusxasida “Ğ ğ” harfining ustki belgisi
 * tushib qolgan va u oddiy “g” bo‘lib ko‘rinadi. Bu fayl asl shriftdan olingan: lotin, kirill va tinish belgilari.
 */
export const golos = localFont({ src: './golos.woff2', weight: '400 900', variable: '--f-golos', display: 'swap' })
