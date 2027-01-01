# syntax=docker/dockerfile:1
# Production image: Next.js 16 (standalone) + Payload CMS 3 + PostgreSQL.
#
# Sukut böyiça build bazaga ULANMAYDI (--experimental-build-mode compile): Dokploy build konteyneri bazani
# körmasa ham yiğiladi. Baza tuzilmasi ilova işga tuşganda migratsiyalar bilan yaratiladi (payload.config.ts → prodMigrations).
#
# Dokploy sozlamalari (docs/admin-qollanma.md, 8-bölim):
#   Build args:  NEXT_PUBLIC_SERVER_URL=https://domen.uz  (NEXT_PUBLIC_WWWUZ_ID — ixtiyoriy)
#   Build secret (ixtiyoriy): database_url — berilsa sahifalar oldindan yiğiladi, pastga qarang
#   Env:         DATABASE_URL, PAYLOAD_SECRET, NEXT_PUBLIC_SERVER_URL, TRUSTED_PROXY_HOPS=1, SMTP_*, TG_*
#   Volumes:     /app/media  va  /app/private-uploads  — doimiy disk (aks holda yuklangan fayllar yöqoladi)

FROM node:24-alpine AS base
RUN apk add --no-cache libc6-compat
ENV NEXT_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@10.15.1 --activate

# ═══ 1. Bog'liqliklar ═══
FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

# ═══ 2. Yiğiş ═══
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# NEXT_PUBLIC_* qiymatlari yiğişda kodga yoziladi — Dokploy'da build arg sifatida beriladi
ARG NEXT_PUBLIC_SERVER_URL=http://localhost:3000
ARG NEXT_PUBLIC_WWWUZ_ID=
ENV NEXT_PUBLIC_SERVER_URL=$NEXT_PUBLIC_SERVER_URL NEXT_PUBLIC_WWWUZ_ID=$NEXT_PUBLIC_WWWUZ_ID
# Ikki rejim:
#  – `database_url` BUILD SECRET berilsa (build konteyneri bazaga ulana olsa): sahifalar oldindan yiğiladi —
#    eng tez variant, sahifalar keşdan beriladi. Secret image qatlamlariga, tarixiga va jurnalga yozilmaydi
#    (build arg'dan farqli). Faqat öqiş huquqli alohida baza foydalanuvçisi tavsiya etiladi.
#      docker build --secret id=database_url,env=DATABASE_URL .
#  – BERILMASA: bazasiz yiğiş (compile), ochiq sahifalar birinchi kirishda chiziladi va server xotirasida 60 soniya
#    saqlanadi (scripts/isr/yoq.mjs). Kabinet, guvohnoma va boshqa shaxsiy sahifalar keshlanmaydi.
# PAYLOAD_SECRET faqat yiğiş uçun vaqtinçalik; haqiqiysi runtime env'dan keladi.
# Xotira: keşsiz bazasiz yiğiş ~500 MB işlatdi (ölçangan); 2 GB çegara 4 GB serverni himoya qiladi.
# `actions_key` BUILD SECRET: server amallarining raqamlari har yig‘ishda bir xil qoladi. Bo‘lmasa, sayt yangilanganda ochiq turgan
# shakl va muharrir oynalari ishlamay qoladi (“Failed to find Server Action”).
RUN --mount=type=secret,id=database_url,required=false --mount=type=secret,id=actions_key,required=false \
    if [ -s /run/secrets/actions_key ]; then export NEXT_SERVER_ACTIONS_ENCRYPTION_KEY="$(cat /run/secrets/actions_key)"; fi; \
    if [ -s /run/secrets/database_url ]; then MODE=""; DB="$(cat /run/secrets/database_url)"; \
    else MODE="--experimental-build-mode compile"; DB="postgres://build:build@127.0.0.1:1/build"; fi; \
    echo "next build ${MODE:-(oldindan yiğiş bilan)}"; \
    PAYLOAD_SECRET=build-time-only DATABASE_URL="$DB" \
    NODE_OPTIONS="--no-deprecation --max-old-space-size=2048" \
    pnpm exec next build $MODE && node scripts/isr/yoq.mjs

# ═══ 3. Işga tuşiriş ═══
FROM node:24-alpine AS runner
RUN apk add --no-cache libc6-compat
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
# Node xotirasi cheklanadi: cheklovsiz u RAM’ni kech tozalaydi. 320 MB yetmay qoldi: 2027-01-01 da sayt shu sabab ikki marta to‘xtadi.
# O‘lchangan: hamma bo‘limi ochilgan va sahifa keshi to‘lgan sayt bo‘sh turganda ham ~290 MB, bot va sahifalar yuklamasida 300–330 MB oladi.
# Dokploy’da konteyner chegarasi 768 MB: qolgani rasm chizish va fayllar uchun (ular bu chegaraga kirmaydi).
ENV NODE_OPTIONS=--max-old-space-size=448

RUN addgroup -S -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

# yuklangan rasmlar va murojaat fayllari — Dokploy'da shu papkalarga volume ulanadi
RUN mkdir -p media/files private-uploads/appeal-files private-uploads/azo-suratlari && chown -R nextjs:nodejs media private-uploads .next

USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
