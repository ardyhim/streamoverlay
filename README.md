# Stream Overlay

Kumpulan **overlay streaming HTML statis** untuk OBS Browser Source dan [Tako](https://tako.id),
plus **builder** untuk merakit parameter, mempratinjau overlay, menyusun kanvas
multi-scene/multi-source seperti OBS, dan mengekspor seluruh *scene collection* ke OBS.

Galeri: https://ardyhim.github.io/streamoverlay/

## Dokumentasi

| Dokumen | Untuk |
| --- | --- |
| [`docs/OVERLAYS.md`](docs/OVERLAYS.md) | Memakai overlay: galeri, parameter URL, OBS, live chat, Tako |
| [`docs/BUILDER.md`](docs/BUILDER.md) | Mengembangkan builder: struktur, manifest, modul, test, deploy |
| [`AGENTS.md`](AGENTS.md) | Panduan singkat proyek untuk AI agent |
| [`docs/SCENE.md`](docs/SCENE.md) | Aturan teknis authoring overlay (OBS, Tako, live chat CSS) |
| [`public/jadenbahtera/README.md`](public/jadenbahtera/README.md) | Dokumentasi tema jadenbahtera |

## Struktur proyek

```
public/<Tema>/   overlay statis (HTML, CSS, Tako) — tanpa build step
src/lib/         logika builder murni + state reaktif + test
src/components/  komponen UI Svelte 5
src/app.css      stylesheet builder
scripts/         kurasi tema dan generator manifest
docs/            dokumentasi proyek dan panduan overlay
index.html       shell Vite yang me-mount src/main.ts
```

Overlay tinggal di `public/` sehingga URL hasil build tetap
`/streamoverlay/<Tema>/starting.html`. Builder di-build ke `dist/` dan di-deploy ke GitHub
Pages lewat GitHub Actions.

## Mulai cepat

Butuh Node 24+.

```bash
npm install
npm run dev      # builder + overlay lewat server lokal (manifest ikut diperbarui)
npm test         # unit test logika builder
npm run check    # type check
npm run build    # regenerate manifest lalu build ke dist/
```

Setelah build, `dist/` berisi builder beserta seluruh overlay. Untuk deploy, set
**Settings → Pages → Source** ke **GitHub Actions**; workflow akan menjalankan test, type
check, build, lalu publish.

## Contoh parameter

```
starting.html?streamer=Jaden&minus=10&bg=transparent
```

Daftar lengkap parameter baku, alias lama, dan setup Tako ada di
[`docs/OVERLAYS.md`](docs/OVERLAYS.md).
