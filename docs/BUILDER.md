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
index.html                entry Vite: shell tipis yang me-mount src/main.ts
src/main.ts               bootstrap Svelte 5
src/App.svelte            layout halaman (header, builder, galeri, catatan)
src/app.css               seluruh stylesheet builder
src/components/           UI Svelte: Builder, Gallery, PreviewStage, Canvas*, field panel
src/lib/                  logika builder murni + state reaktif + test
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

`scripts/build-manifest.mjs` memindai **semua** `public/*/`, termasuk folder yang
di-ignore `.gitignore` (mis. `public/test/`), menghitung parameter yang benar-benar
dibaca tiap scene dan opsi nilai `theme` tiap overlay lewat
`src/lib/param-support.ts`, lalu menulis `src/generated/themes.json`. `.gitignore` hanya
mengatur Git; manifest dan build tetap membaca folder lokal selama ada di disk.

Opsi tema dideteksi dari peta/daftar tema di `<script>`
(`THEMES`, `THEME_CONFIGS`, `validThemes`, ...), selector CSS `data-theme`/`data-palette`,
atribut default di `<html>`/`<body>`, dan perbandingan literal di sekitar pembacaan
parameter `theme`. Nilai default selalu berada di urutan pertama; alias tidak ditawarkan;
opsi khusus `all` (auto-cycle) ditambahkan di akhir hanya bila overlay menangani
`theme=all`. Builder memakai opsi hasil deteksi per file aktif, lalu fallback ke `themes`
di kurasi atau `light`/`dark` bila overlay tidak punya varian terdeteksi. Tema atau file
baru otomatis terdeteksi; tema tanpa entri kurasi tetap muncul dengan label hasil derivasi
dan peringatan di output build.

UI builder mengimpor `THEMES` dari `src/lib/themes.ts`, yang membaca
`src/generated/themes.json`, jadi tidak ada lagi daftar tema hardcoded di `index.html`.

Overlay Tako yang dikenali builder: `tako/alert.html`, `tako/songshare.html`,
`tako/milestone.html`, `tako/timer.html`, dan `tako/leaderboard.html`. Galeri dan mode
Tako menampilkan preview berisi data dummy — placeholder `{{...}}` di markup di-escape
HTML, di `<script>` di-escape JS, sedangkan token JSON (`queue`, `steps`, `rankings`)
dan angka (`timerEndAt`, `timerAddedMs`, `percentage`, `overallPercentage`,
`stepIndex`, `stepCount`) ditempel
mentah. Timer dummy memakai `Date.now()` agar hitung mundur tetap berjalan saat preview.
Tombol Copy tetap menyalin template asli dengan placeholder utuh.

`npm run dev` menjalankan manifest sekali saat server start, lalu mengulanginya setiap ada
file HTML/CSS ditambah, dihapus, atau diubah di `public/`. `npm run build` selalu
menjalankannya sebelum Vite build.

Scene baru di tema yang **sudah dikurasi** tetap harus ditambahkan ke
`scripts/themes.curated.json` agar muncul di galeri; manifest hanya melaporkan warning.


## Modul logika

| Modul | Isi |
| --- | --- |
| `src/lib/params.ts` | daftar parameter baku, alias, normalisasi, query, mode chat |
| `src/lib/param-support.ts` | deteksi parameter dan opsi nilai `theme` yang dibaca dari overlay statis |
| `src/lib/themes.ts` | akses registry, item galeri, pilihan chat/Tako |
| `src/lib/url.ts` | URL scene, cache bust, base export |
| `src/lib/tako.ts` | pengisian placeholder Tako dengan data dummy (alert, song share, milestone, timer, leaderboard) |
| `src/lib/chat-preview.ts` | markup live chat tiruan untuk preview CSS |
| `src/lib/builder-notes.ts` | catatan kombinasi parameter di params builder |
| `src/lib/builder-state.svelte.ts` | state reaktif Svelte 5: mode, parameter, preview, scene/source, localStorage, export |
| `src/lib/canvas.ts` | geometri kanvas, snap, layer, helper scene collection |
| `src/lib/obs-export.ts` | penyusun scene collection OBS (JSON) |

Semua modul logika bebas DOM dan diuji lewat Vitest. `obs-export.test.ts` memvalidasi bentuk JSON
terhadap `public/Droplets/obs.json` sebagai referensi skema. `builder-state.svelte.ts`
menghubungkan modul murni ke browser; komponen Svelte hanya mengurus markup dan interaksi.

## Canvas (OBS)

Mode **Canvas** di builder meniru OBS, bukan sekadar menghasilkan JSON.

- **Scene collection** disimpan di `localStorage` (`streamoverlay.builder.canvas.v4`).
  Proyek lama v3 (dan format satu daftar `sources` v2) dimigrasikan otomatis. Source
  lama tanpa `sourceId` dianggap sumber mandiri.
- Panel kiri berisi daftar scene: tambah, duplikat, hapus, urutkan, dan ganti nama.
  Scene terakhir tidak bisa dihapus; isinya dikosongkan seperti di OBS. Duplikat scene
  memakai sumber yang sama (scene item baru), seperti Add Existing.
- Panel tengah berisi source scene aktif: Overlay, Live chat, dan Tako. Source punya
  visibilitas, kunci posisi, urutan layer, serta bisa diduplikat/dihapus. Tombol
  **+ Tambah source** membuka pemilih dengan tab jenis source (Overlay, Live chat, Tako,
  Existing), pencarian lintas tema, daftar tema di kiri, dan detail file di kanan. Tema
  terakhir yang dipakai ditandai dan dipilih lagi saat pemilih dibuka. `↑`/`↓` berpindah
  hasil, `Enter` menambah, `Esc` menutup.
- **Duplikat source** membuat definisi browser source baru yang independen. Untuk
  memakai source yang sama di scene lain, buka **+ Tambah source** lalu pilih tab
  **Existing**: dialog menampilkan pencarian nama/tema/scene, daftar scene pemakai, dan
  penanda bila source sudah ada di scene aktif. Scene item baru dibuat
  dengan `sourceId` yang sama, sehingga URL, tema, nilai, dan opsi browser source
  dibagi; posisi, ukuran, crop, visibilitas, dan layer tetap per scene. Export OBS
  menghasilkan satu record `browser_source` (satu audio) yang dipakai beberapa scene
  item; scene item lain diskalakan bila ukurannya berbeda.
- Kanvas 1920×1080 atau 1080×1920 mendukung drag, resize handle, dan snapping.
- Tahan **Alt** lalu tarik handle tepi/pojok untuk **crop** source seperti OBS. Crop juga
  bisa diatur lewat field Crop kiri/atas/kanan/bawah dan di-reset dengan tombol
  **Reset crop**. Nilai crop disimpan bersama source dan diekspor ke `crop_left`,
  `crop_top`, `crop_right`, `crop_bottom` pada scene item OBS.
- Opsi browser source seperti OBS: **Control audio via OBS**, **Shutdown source when
  not visible**, dan **Refresh browser when scene becomes active**. Nilainya disimpan
  bersama source dan diekspor ke `reroute_audio`, `shutdown`, dan `restart_when_active`.
- **Export OBS** menulis seluruh scene ke satu *scene collection* (nama unik,
  `scene_order`, `current_scene`) memakai `buildSceneCollection()` dari
  `src/lib/obs-export.ts`. URL/CSS di-resolve per source, termasuk CSS live chat dan
  placeholder overlay key Tako.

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

`index.html` sekarang hanya shell Vite; seluruh UI builder hidup di komponen Svelte 5 di
`src/components/` dengan state terpusat di `src/lib/builder-state.svelte.ts`. Daftar tema
untuk galeri, params builder, dan canvas dibaca dari `src/lib/themes.ts` (manifest
`src/generated/themes.json`). Canvas mode memakai `buildSceneCollection()` dari
`src/lib/obs-export.ts` untuk export seluruh scene collection. Tidak ada lagi salinan
inline logika builder di `index.html`.
