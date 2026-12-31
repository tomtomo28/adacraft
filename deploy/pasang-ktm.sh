#!/usr/bin/env bash
# Memasang company profile KTM di ktm.makuaria.tech pada Caddy yang sudah berjalan.
# Aman dijalankan ulang. Situs lain tidak diubah; bila ada gangguan, pengaturan lama dikembalikan.
set -euo pipefail

VERSI=7cfc641dfca4eeb4bf165356583c930de5317df1
ALAMAT=ktm.makuaria.tech
WADAH=smartdemo-caddy-1
CADDYFILE=/opt/makuaria-web/Caddyfile
SITUS=/opt/makuaria-web/situs
TUJUAN=$SITUS/ktm
LAIN="makuaria.com crm.makuaria.com pos.makuaria.com ngulipos.makuaria.tech makuaria.tech smart-learning.makuaria.com print.makuaria.com"

gagal() { echo "GAGAL: $*" >&2; exit 1; }
caddy_() { docker exec -w /etc/caddy "$WADAH" caddy "$1" --config /etc/caddy/Caddyfile --adapter caddyfile; }
kode() { curl -s -o /dev/null -m 10 --noproxy '*' --resolve "$1:443:127.0.0.1" -w '%{http_code}' "https://$1/" || true; }

main() {
  local tmp cadangan baru=0 awal akhir s i
  [ "$(id -u)" = 0 ] || gagal "jalankan sebagai root"
  [ -f "$CADDYFILE" ] && [ -d "$SITUS" ] || gagal "folder makuaria-web tidak ditemukan"
  docker exec "$WADAH" cat /etc/caddy/Caddyfile | cmp -s - "$CADDYFILE" \
    || gagal "Caddyfile di server berbeda dengan yang dibaca Caddy. Tidak ada yang diubah."
  if [ -e "$TUJUAN" ] && [ ! -e "$TUJUAN/.company-profile" ]; then
    gagal "$TUJUAN sudah ada dan bukan dari skrip ini. Tidak ada yang diubah."
  fi

  echo "1/4 Mengunduh halaman"
  tmp=$(mktemp -d "$SITUS/.ktm-XXXXXX")
  trap "rm -rf '$tmp'" EXIT
  curl -fsSL -m 120 "https://codeload.github.com/tomtomo28/adacraft/tar.gz/$VERSI" -o "$tmp/a.tgz"
  mkdir "$tmp/isi"
  tar -xzf "$tmp/a.tgz" -C "$tmp/isi" --no-same-owner --strip-components=2 "adacraft-$VERSI/company-profile"
  [ -s "$tmp/isi/index.html" ] || gagal "unduhan tidak lengkap"
  touch "$tmp/isi/.company-profile"
  chmod -R u=rwX,go=rX "$tmp/isi"

  echo "2/4 Memeriksa pengaturan yang ada"
  caddy_ validate >"$tmp/log" 2>&1 || { tail -5 "$tmp/log"; gagal "pengaturan lama bermasalah. Tidak ada yang diubah."; }
  awal=""; for s in $LAIN; do awal="$awal $s=$(kode "$s")"; done

  echo "3/4 Memasang"
  [ ! -e "$TUJUAN" ] || mv "$TUJUAN" "$tmp/lama"
  mv "$tmp/isi" "$TUJUAN"
  if ! grep -q "^$ALAMAT {" "$CADDYFILE"; then
    baru=1
    cadangan="$CADDYFILE.sebelum-ktm.$(date +%Y%m%d%H%M%S)"
    cp -p "$CADDYFILE" "$cadangan"
    # Ditambahkan di akhir, bukan mengganti file, supaya Docker tetap membaca file yang sama
    printf '\n%s {\n\tencode zstd gzip\n\troot * /landing/ktm\n\tfile_server {\n\t\thide .*\n\t}\n}\n' "$ALAMAT" >> "$CADDYFILE"
    if ! caddy_ validate >"$tmp/log" 2>&1 || ! caddy_ reload >"$tmp/log" 2>&1; then
      cat "$cadangan" > "$CADDYFILE"
      tail -5 "$tmp/log"
      gagal "pengaturan baru ditolak dan sudah dikembalikan seperti semula."
    fi
  fi

  echo "4/4 Memeriksa hasil (paling lama sekitar 1 menit)"
  sleep 2
  akhir=""; for s in $LAIN; do akhir="$akhir $s=$(kode "$s")"; done
  if [ "$awal" != "$akhir" ]; then
    echo "sebelum:$awal"; echo "sesudah:$akhir"
    if [ "$baru" = 1 ]; then
      cat "$cadangan" > "$CADDYFILE"; caddy_ reload >/dev/null 2>&1 || true
      gagal "situs lain berubah, jadi pengaturan lama dikembalikan."
    fi
  fi
  echo "Situs lain:$akhir"
  for i in $(seq 12); do
    [ "$(kode "$ALAMAT")" = 200 ] && { echo "BERHASIL: https://$ALAMAT"; return; }
    sleep 4
  done
  echo "Terpasang, tetapi sertifikat HTTPS belum siap. Coba buka https://$ALAMAT beberapa menit lagi."
}
main "$@"
