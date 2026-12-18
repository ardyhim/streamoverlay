/**
 * Registry tema untuk galeri dan builder.
 *
 * Data berasal dari `src/generated/themes.json` yang dibuat
 * `scripts/build-manifest.mjs` dengan menggabungkan isi `public/`
 * (sumber kebenaran file) dan `scripts/themes.curated.json` (label & deskripsi).
 * Tambah tema cukup dengan menambah folder di `public/`.
 */

import manifest from '../generated/themes.json'

export type ItemKind = 'scene' | 'css' | 'source'

export interface SceneEntry {
  file: string
  label: string
  desc?: string
}

export interface ExtraEntry {
  kind: 'css' | 'source'
  label: string
  file: string
  desc?: string
  /** `false` = stylesheet bukan untuk halaman live chat YouTube, jangan dipratinjau. */
  preview?: boolean
}

export interface ThemeEntry {
  id: string
  themes?: string[]
  darkThemes?: string[]
  scenes: SceneEntry[]
  extras?: ExtraEntry[]
  /** Diisi otomatis oleh manifest untuk tema yang belum dikurasi. */
  generated?: boolean
}

export interface GalleryItem {
  kind: ItemKind
  label: string
  file: string
  desc: string
  href: string
}

export interface ParamSupportManifest {
  themes: ThemeEntry[]
  paramSupport: Record<string, string[] | undefined>
  themeOptions?: Record<string, string[] | undefined>
}

export const THEMES: ThemeEntry[] = (manifest as ParamSupportManifest).themes

/** Parameter baku yang dibaca tiap scene, hasil scan saat build. */
export const PARAM_SUPPORT: Record<string, string[] | undefined> = (manifest as ParamSupportManifest).paramSupport

/** Opsi nilai parameter `theme` yang dikenali tiap overlay, hasil scan saat build. */
export const THEME_OPTIONS: Record<string, string[] | undefined> =
  (manifest as ParamSupportManifest).themeOptions ?? {}

export const GITHUB_BLOB = 'https://github.com/ardyhim/streamoverlay/blob/main/public/'

export const TAKO_ALERT = 'tako/alert.html'
export const TAKO_SONG = 'tako/songshare.html'
export const TAKO_MILESTONE = 'tako/milestone.html'
export const TAKO_TIMER = 'tako/timer.html'
export const TAKO_LEADERBOARD = 'tako/leaderboard.html'
export const TAKO_OVERLAYS = [
  { file: TAKO_ALERT, label: 'Alert' },
  { file: TAKO_SONG, label: 'Song Share' },
  { file: TAKO_MILESTONE, label: 'Milestone' },
  { file: TAKO_TIMER, label: 'Timer' },
  { file: TAKO_LEADERBOARD, label: 'Leaderboard' }
] as const

export const FALLBACK_THEMES = ['light', 'dark'] as const

export function takoOverlayLabel(file: string): string {
  return TAKO_OVERLAYS.find((overlay) => overlay.file === file)?.label ?? 'Tako'
}

export function themeTakoOverlays(theme: ThemeEntry) {
  return TAKO_OVERLAYS.filter((overlay) =>
    (theme.extras ?? []).some((extra) => extra.kind === 'source' && extra.file === overlay.file)
  )
}

export function themeHasTako(theme: ThemeEntry): boolean {
  return themeTakoOverlays(theme).length > 0
}

export function isTakoOverlayFile(file: string): boolean {
  return TAKO_OVERLAYS.some((overlay) => overlay.file === file)
}

export function themeChatStyles(theme: ThemeEntry): ExtraEntry[] {
  return (theme.extras ?? []).filter(
    (extra) => extra.kind === 'css' && extra.preview !== false && /^livechat[^/]*\.css$/i.test(extra.file)
  )
}

export function themeHasChat(theme: ThemeEntry): boolean {
  return themeChatStyles(theme).length > 0
}

export function firstChatTheme(): ThemeEntry {
  return THEMES.find(themeHasChat) ?? THEMES[0]
}

export function firstTakoTheme(): ThemeEntry {
  return THEMES.find(themeHasTako) ?? THEMES[0]
}

export function itemsOf(theme: ThemeEntry): GalleryItem[] {
  const items: GalleryItem[] = theme.scenes.map((scene) => ({
    kind: 'scene',
    label: scene.label,
    file: scene.file,
    desc: scene.desc ?? '',
    href: theme.id + '/' + scene.file
  }))
  for (const extra of theme.extras ?? []) {
    items.push({
      kind: extra.kind,
      label: extra.label,
      file: extra.file,
      desc: extra.desc ?? '',
      // Overlay Tako berisi placeholder {{...}}, jadi sumbernya dibuka di GitHub.
      href: extra.kind === 'source' ? GITHUB_BLOB + theme.id + '/' + extra.file : theme.id + '/' + extra.file
    })
  }
  return items
}

export function findTheme(id: string | null | undefined): ThemeEntry {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0]
}

/** Opsi tema hasil deteksi isi overlay; fallback ke kurasi/light-dark bila kosong. */
export function overlayThemeOptions(themeId: string, file: string | null | undefined): readonly string[] | undefined {
  if (!file) return undefined
  const options = THEME_OPTIONS[themeId + '/' + file]
  return options?.length ? options : undefined
}

export function themeList(theme: ThemeEntry, file?: string | null): readonly string[] {
  const detected = overlayThemeOptions(theme.id, file)
  if (detected) return detected
  return theme.themes?.length ? theme.themes : FALLBACK_THEMES
}

/** Palet gelap: `darkThemes` eksplisit, atau nama palet yang mengandung "dark". */
export function themeIsDark(theme: ThemeEntry, value: string | null | undefined): boolean {
  const dark = theme.darkThemes ?? ['dark']
  return dark.includes(String(value ?? '').toLowerCase())
}

export function kindLabel(kind: string): string {
  return kind === 'chat' ? 'Live chat' : kind === 'tako' ? 'Tako' : 'Overlay'
}

export function kindShort(kind: string): string {
  return kind === 'chat' ? 'CHAT' : kind === 'tako' ? 'TAKO' : 'OVR'
}

export function canvasSourceLabel(kind: string, theme: ThemeEntry, file: string): string {
  const base = kindLabel(kind) + ' · ' + theme.id
  if (kind === 'chat') return base
  const list = kind === 'tako' ? themeTakoOverlays(theme) : theme.scenes
  const item = list.find((entry) => entry.file === file)
  return item ? base + ' — ' + item.label : base
}

export interface PickerOption {
  theme: string
  file: string
  label: string
  desc: string
}

export function canvasPickerOptions(kind: string): PickerOption[] {
  const options: PickerOption[] = []
  for (const theme of THEMES) {
    const files: Array<{ file: string; label: string; desc?: string }> =
      kind === 'chat' ? themeChatStyles(theme) : kind === 'tako' ? themeTakoOverlays(theme) : theme.scenes
    for (const item of files) {
      options.push({ theme: theme.id, file: item.file, label: item.label, desc: item.desc ?? '' })
    }
  }
  return options
}

/** Scene default sebuah tema, dipakai saat sumber baru dibuat tanpa pilihan eksplisit. */
export function defaultSceneFile(theme: ThemeEntry): string {
  return theme.scenes[0]?.file ?? 'starting.html'
}
