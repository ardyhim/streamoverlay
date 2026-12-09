# Panduan Builder

Builder adalah aplikasi **Vite 7 + Svelte 5 + TypeScript** untuk galeri overlay, params
builder, preview Tako/live chat, kanvas OBS, dan export *scene collection*. Overlay di
`public/` tetap HTML statis tanpa build step.

Untuk aturan kerja AI agent/kontributor di area builder, lihat
[`../AGENTS.md`](../AGENTS.md). Untuk aturan authoring overlay, lihat
[`SCENE.md`](SCENE.md).

## Menjalankan

Butuh **Node 24+** karena `npm run manifest` memakai *type-stripping* bawaan Node.

```bash
npm install
npm run dev      # builder + overlay lewat server lokal
npm test         # unit test logika builder
npm run check    # type check
npm run build    # regenerate manifest lalu build ke dist/
npm run preview  # cek hasil build
```

## Struktur

```
public/<Tema>/            overlay statis: scene HTML, livechat*.css, tako/*.html
src/lib/                  logika builder murni + test
src/generated/themes.json manifest registry (di-commit, dibuat ulang saat dev/build)
scripts/themes.curated.json  label, deskripsi, urutan scene, penanda stylesheet
scripts/build-manifest.mjs   penggabung isi public/ + data kurasi
.github/workflows/deploy.yml test → type check → build → deploy Pages
```

URL overlay hasil build tetap `/streamoverlay/<Tema>/starting.html`, sama seperti sebelum
builder punya build step, karena seluruh folder tema disalin dari `public/` ke root `dist/`.

## Registry tema

Sumber kebenaran dibagi dua:

- **Isi `public/`** menentukan file apa yang benar-benar ada.
- **`scripts/themes.curated.json`** menentukan label, deskripsi, urutan tampil, dan penanda
  seperti `preview: false` untuk stylesheet yang bukan halaman live chat.

`scripts/build-manifest.mjs` memindai `public/*/`, menghitung parameter yang benar-benar
dibaca tiap scene lewat `src/lib/param-support.ts`, lalu menulis
`src/generated/themes.json`. Tema atau file baru otomatis terdeteksi; tema tanpa entri
kurasi tetap muncul dengan label hasil derivasi dan peringatan di output build.

UI builder mengimpor `THEMES` dari `src/lib/themes.ts`, yang membaca
`src/generated/themes.json`, jadi tidak ada lagi daftar tema hardcoded di `index.html`.

`npm run dev` menjalankan manifest sekali saat server start, lalu mengulanginya setiap ada
file HTML/CSS ditambah, dihapus, atau diubah di `public/`. `npm run build` selalu
menjalankannya sebelum Vite build.

Scene baru di tema yang **sudah dikurasi** tetap harus ditambahkan ke
`scripts/themes.curated.json` agar muncul di galeri; manifest hanya melaporkan warning.


## Modul logika

| Modul | Isi |
| --- | --- |
| `src/lib/params.ts` | daftar parameter baku, alias, normalisasi, query, mode chat |
| `src/lib/param-support.ts` | deteksi parameter yang dibaca dari `<script>` overlay |
| `src/lib/themes.ts` | akses registry, item galeri, pilihan chat/Tako |
| `src/lib/url.ts` | URL scene, cache bust, base export |
| `src/lib/tako.ts` | pengisian placeholder Tako dengan data dummy |
| `src/lib/chat-preview.ts` | markup live chat tiruan untuk preview CSS |
| `src/lib/builder-notes.ts` | catatan kombinasi parameter di params builder |
| `src/lib/canvas.ts` | geometri kanvas, snap, layer, konversi orientasi |
| `src/lib/obs-export.ts` | penyusun scene collection OBS (JSON) |

Semua modul bebas DOM dan diuji lewat Vitest. `obs-export.test.ts` memvalidasi bentuk JSON
terhadap `public/Droplets/obs.json` sebagai referensi skema.

## Menambah tema

1. Tambah folder di `public/<Tema>/` berisi scene HTML (dan `tako/` atau `livechat*.css`
   bila ada). Ikuti aturan authoring di [`SCENE.md`](SCENE.md).
2. Opsional: tambah entri di `scripts/themes.curated.json` untuk label/deskripsi/urutan.
3. Jalankan `npm run manifest` lalu `npm test`. Saat `npm run dev`, manifest juga dibuat
   ulang otomatis ketika isi `public/` berubah.
4. Cek galeri lewat `npm run dev`; tema baru langsung muncul karena UI membaca manifest,
   lalu `npm run build` sebelum PR.

## Deploy

GitHub Pages di-deploy lewat GitHub Actions dari hasil `npm run build`, bukan dari root
branch. Set **Settings → Pages → Source** ke **GitHub Actions** sekali saja. Workflow
memakai `BASE=/${{ github.event.repository.name }}/` agar cocok untuk project site.

## Status transisi

`index.html` lama masih menjadi entry builder, tetapi daftar tema untuk galeri, params
builder, dan canvas sekarang dibaca dari `src/lib/themes.ts` (manifest
`src/generated/themes.json`). Modul lain di `src/lib/` (params, URL, tako, chat-preview,
canvas, obs-export) belum dipakai UI lama; port UI ke Svelte direncanakan sebagai fase
terpisah.
