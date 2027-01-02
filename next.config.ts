import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

import { locales } from './src/i18n/config'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

const nextConfig: NextConfig = {
  // Docker image uçun: server.js va faqat kerakli node_modules (.next/standalone) — Dockerfile'ga qarang
  output: 'standalone',
  poweredByHeader: false,
  // sahifa keshi faqat xotirada (50 MB): ortig‘i eskisidan boshlab chiqariladi
  cacheHandler: path.resolve(dirname, 'scripts/isr/xotira.cjs'),
  experimental: {
    // shakllardagi fayl (jami 10 MB gacha) va so‘rovning o‘z ortiqchasi uchun; ikkinchisi — proxy.ts dan o‘tadigan
    // so‘rov chegarasi: u 10 MB turganda ortig‘i kesilib, shakl “Unexpected end of form” xatosi bilan to‘xtardi
    serverActions: { bodySizeLimit: '12mb' },
    proxyClientMaxBodySize: '12mb',
  },
  // guvohnoma shablonlari va shriftlari ishlash vaqtida diskdan o‘qiladi — standalone yig‘ishga qo‘shiladi
  outputFileTracingIncludes: { '/api/tuzilma/**': ['./src/lib/tuzilma/shablon/**', './src/lib/tuzilma/shrift/**'], '/api/guvohnoma/**': ['./src/lib/guvohnoma/shablon/**', './src/lib/guvohnoma/shrift/**'], '/boshqaruv/tabriknoma': ['./src/lib/tabrik/shablon/**', './src/lib/tabrik/shrift/**'], '/boshqaruv/tugilgan-kun': ['./src/lib/tabrik/tugilgan/fon/**', './src/lib/tabrik/tugilgan/shrift/**', './src/lib/tabrik/tugilgan/qolyozma.json'] },
  images: {
    // 124/248 va 280/560 — “Yetakchilik maktabi” portretlarining ekrandagi aniq o'lchami (oddiy va zich ekran)
    imageSizes: [32, 48, 64, 96, 124, 128, 248, 256, 280, 384, 560],
    qualities: [75, 90],
    localPatterns: [
      {
        pathname: '/api/media/file/**',
      },
      {
        pathname: '/img/**',
      },
    ],
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  turbopack: {
    root: path.resolve(dirname),
  },
  // Xavfsizlik sarlavhalari: sayt boşqa saytlar içiga (iframe) joylanmaydi, fayl turi taxmin qilinmaydi,
  // taşqi saytlarga faqat domen uzatiladi, kamera/mikrofon/joylaşuvdan foydalanilmaydi
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          // ichki skriptlarga tegmaydi: sayt begona sahifaga joylanmaydi, shakl faqat o‘zimizga yuboriladi, <base> almashtirilmaydi
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'" },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
        ],
      },
      // Ochiq sahifalar serverda keshlanadi (scripts/isr), brauzer esa har safar yangisini so‘raydi (o‘zgarmagan bo‘lsa, 304). Aks holda Next
      // `stale-while-revalidate` ni bir yilga qo‘yadi va qayta kirgan odamga brauzeridagi eski sahifa ko‘rsatiladi. Shaxsiy sahifalar o‘zining `no-store` ida qoladi.
      ...[`/:locale(${locales.join('|')})`, `/:locale(${locales.join('|')})/((?!kabinet|yetakchi|guvohnoma|portfolio|tekshiruv|korish).*)`].map((source) => ({
        source,
        headers: [{ key: 'Cache-Control', value: 'private, no-cache' }],
      })),
      {
        // public/ dagi rasmlar: bir kun keşdan olinadi, keyin fonda tekşiriladi (deploy'da yangilangan rasm bir kun içida körinadi)
        source: '/img/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
    ]
  },
  // “Faoliyat”dagi yetakçilar va boşlanğiç taşkilotlar bandlari olib taşlandi: ular endi “Biz haqimizda → Boşlanğiç taşkilotlar” da
  async redirects() {
    // til qismi faqat saytdagi tillar bilan cheklangan — tekşirilmagan qiymat Location ga tuşmaydi
    const loc = `:locale(${locales.join('|')})`
    const to = `/${loc}/biz-haqimizda/boshlangich-tashkilotlar`
    return [
      { source: `/${loc}/faoliyat/yetakchilar`, destination: to, permanent: true },
      {
        source: `/${loc}/faoliyat/yetakchilar/otm`,
        destination: `${to}/oliy-talim`,
        permanent: true,
      },
      {
        source: `/${loc}/faoliyat/yetakchilar/harbiy`,
        destination: `${to}/harbiy`,
        permanent: true,
      },
      {
        source: `/${loc}/faoliyat/otm-tashkilotlar`,
        destination: `${to}/oliy-talim`,
        permanent: true,
      },
      {
        source: `/${loc}/faoliyat/harbiy-tashkilotlar`,
        destination: `${to}/harbiy`,
        permanent: true,
      },
      // “Köngillilik va iştirok” sahifasi olib taşlandi
      {
        source: `/${loc}/faoliyat/ishtirok`,
        destination: `/${loc}/faoliyat/elonlar`,
        permanent: true,
      },
    ]
  },
}

const sozlama = withPayload(nextConfig, { devBundleServerPackages: false })

/**
 * Payload butun saytga `Critical-CH: Sec-CH-Prefers-Color-Scheme` qo‘shadi (faqat eski /admin mavzusi uchun kerak). Shu sarlavha tufayli
 * brauzer birinchi javobni tashlab, sahifani ikkinchi marta so‘raydi: har bir yangi mehmon 0,2–1 soniya ortiqcha kutadi. Faqat /admin da qoldiriladi.
 */
const barcha = sozlama.headers!
sozlama.headers = async () => (await barcha()).map((h) => (h.headers.some((x) => x.key === 'Critical-CH') ? { ...h, source: '/admin/:path*' } : h))

export default sozlama
