#!/bin/sh
# Sayt bazasi va yuklangan fayllarning kunlik zaxirasi. Serverda: /root/zaxira/kunlik.sh, cron: 0 4 * * *
#   • baza har kuni (14 kun saqlanadi), oy boshidagisi 12 oy saqlanadi;
#   • yuklangan rasm va fayllar har yakshanba (4 ta nusxa saqlanadi);
#   • zaxira o‘qilishi tekshiriladi: buzilgan nusxa “bor” deb hisoblanmaydi;
#   • qo‘lda olingan zaxiralarga (chiqarish-*.dump va boshqalar) tegilmaydi.
# Zaxira shu serverda turadi: disk yo‘qolsa yordam bermaydi. Tashqi nusxa uchun shu papkani boshqa serverga ko‘chirish kerak.
set -eu
JOY=${JOY:-/root/zaxira/kunlik}
mkdir -p "$JOY" && chmod 700 "$JOY"
DB=$(docker ps --format '{{.Names}}' | grep yoshlardb | head -1)
[ -n "$DB" ] || { echo "$(date '+%F %T') XATO: baza konteyneri topilmadi"; exit 1; }
F="$JOY/baza-$(date +%Y%m%d).dump"
docker exec "$DB" pg_dump -U yoshlar -Fc yoshlar > "$F.tmp"
N=$(docker exec -i "$DB" pg_restore -l < "$F.tmp" | grep -c 'TABLE DATA' || true)
[ "$N" -gt 300 ] || { echo "$(date '+%F %T') XATO: zaxira to‘liq emas ($N jadval)"; rm -f "$F.tmp"; exit 1; }
mv "$F.tmp" "$F" && chmod 600 "$F"
[ "$(date +%d)" = 01 ] && cp -p "$F" "$JOY/oylik-$(date +%Y%m).dump"
ls -1t "$JOY"/baza-*.dump | tail -n +15 | xargs -r rm -f
ls -1t "$JOY"/oylik-*.dump 2>/dev/null | tail -n +13 | xargs -r rm -f
if [ "$(date +%u)" = 7 ] || ! ls "$JOY"/fayllar-*.tar.gz >/dev/null 2>&1; then
  T="$JOY/fayllar-$(date +%Y%m%d).tar.gz"
  tar czf "$T.tmp" -C /var/lib/docker/volumes yoshlar-media yoshlar-uploads && mv "$T.tmp" "$T" && chmod 600 "$T"
  ls -1t "$JOY"/fayllar-*.tar.gz | tail -n +5 | xargs -r rm -f
fi
echo "$(date '+%F %T') zaxira tayyor: $F ($(du -h "$F" | cut -f1), $N jadval)"
