# AGENTS.md

- **Overlay** di `public/<Tema>/` → ikuti [`docs/SCENE.md`](docs/SCENE.md).
  Aturan desain overlay tidak berlaku untuk UI builder.
- **Builder** (Vite + Svelte 5 + TypeScript) → lihat [`docs/BUILDER.md`](docs/BUILDER.md).
- Jangan edit `src/generated/themes.json`; tambah folder di `public/` lalu
  `npm run manifest`.
- Sebelum selesai: `npm test && npm run check && npm run build`.

Dokumentasi lain: [`README.md`](README.md), [`docs/OVERLAYS.md`](docs/OVERLAYS.md).
