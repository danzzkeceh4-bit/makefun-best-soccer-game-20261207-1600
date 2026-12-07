# Kilat Cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/danzzkeceh4-bit/makefun-best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/danzzkeceh4-bit/makefun-best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Final Kilat Cup di stadion senja: **Kilat FC** (kuning-amber) vs **Bayu United** (teal).
Game sepak bola 2D top-down — 90 detik waktu nyata dimainkan sebagai 90 menit,
siapa paling banyak gol menang.

## Cara main

| Kontrol | Aksi |
| --- | --- |
| WASD / panah | Gerakkan pemain aktif |
| Spasi (tahan lalu lepas) | Tendang — makin lama ditahan, makin kuat |
| Shift | Sprint |
| X | Ganti ke pemain Kilat terdekat bola |
| Klik pemain sendiri | Jadikan pemain itu aktif |
| Klik arah di lapangan | Arah tendangan berikutnya |

## Yang ada di dalam game

- **Fisika bola** — gesekan, pantulan tiang gawang, tendangan charged.
- **AI lawan** — Bayu United pressing, marking, dan kiper yang bereaksi terhadap bola.
- **Pergantian pemain otomatis** ke Kilat yang terdekat bola, plus ganti manual (X / klik).
- **Jam pertandingan** berjalan 00:00 → 90:00 di scoreboard, kick-off ulang tiap gol.
- **Layar full-time** — skor akhir, pencetak gol + menit, statistik (tembakan, tepat sasaran, penguasaan bola).
- **Deterministik** — `?seed=N` mengunci RNG; `?shot=start|play|goal|end` me-render scene tetap untuk screenshot.

## Jalankan lokal

```sh
node serve.ts
# buka http://localhost:8080
```

Tidak ada library, tidak ada network request — murni canvas + JavaScript.

## Build dossier

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Lisensi: MIT — lihat [LICENSE](LICENSE).
