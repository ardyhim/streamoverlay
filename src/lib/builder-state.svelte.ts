/**
 * State reaktif builder (Svelte 5 runes).
 *
 * Satu instance dipakai seluruh aplikasi: mode, tema/scene aktif, nilai
 * parameter, preview Tako/live chat, dan scene collection ala OBS. Semua
 * logika murni (URL, geometri, export) tetap di modul `src/lib/*.ts`; modul
 * ini hanya menyimpan state dan menghubungkannya ke DOM/browser.
 */

import {
  THEMES,
  PARAM_SUPPORT as MANIFEST_PARAM_SUPPORT,
  TAKO_ALERT,
  TAKO_LEADERBOARD,
  TAKO_MILESTONE,
  TAKO_SONG,
  TAKO_TIMER,
  canvasPickerOptions,
  canvasSourceLabel,
  findTheme,
  firstChatTheme,
  firstTakoTheme,
  itemsOf,
  kindLabel,
  kindShort,
  takoOverlayLabel,
  themeChatStyles,
  themeHasChat,
  themeHasTako,
  themeIsDark,
  themeList,
  themeTakoOverlays,
  type GalleryItem,
  type PickerOption,
  type ThemeEntry
} from './themes.ts'
import {
  PARAMS,
  liveChatUrl,
  normalizeParamValue,
  pickParamValues,
  type ParamKey,
  type ParamValues
} from './params.ts'
import { exportBaseUrl, resolveUrl, sceneUrl } from './url.ts'
import { builderNotes } from './builder-notes.ts'
import { chatPreviewHtml } from './chat-preview.ts'
import {
  fillTako,
  takoPlaceholderUrl,
  takoValuesFromRaw,
  withBase,
  type TakoRaw
} from './tako.ts'
import { detectParamSupport, detectThemeOptions } from './param-support.ts'
import {
  activeScene as pickActiveScene,
  boxFor,
  canvasModel,
  clampBox,
  createScene,
  cropByDelta,
  cropOf,
  defaultSourceOptions,
  duplicateScene,
  moveLayer,
  moveScene,
  newSourceId,
  nextZ,
  orderedByLayer,
  sceneById,
  scaleForOrientation,
  sourceById,
  sourceKey,
  uniqueSceneName,
  type Box,
  type CanvasModel,
  type CanvasOrientation,
  type CanvasScene,
  type CanvasSource,
  type CropKey,
  type CroppedBox,
  type SourceCrop,
  type SourceKind,
  type SourceOptionKey
} from './canvas.ts'
import {
  buildSceneCollection,
  exportCollectionName,
  exportFileName,
  type ExportScene,
  type ExportSource
} from './obs-export.ts'

export type Mode = 'scene' | 'canvas' | 'tako' | 'chat'
export type LoadState = 'idle' | 'loading' | 'ready' | 'error'

const STORAGE_KEY = 'streamoverlay.builder.canvas.v4'
const PREVIOUS_STORAGE_KEY = 'streamoverlay.builder.canvas.v3'
const LEGACY_STORAGE_KEY = 'streamoverlay.builder.canvas.v2'

export const CHAT_CANVAS: CanvasModel = { width: 1920, height: 1080 }
export const CHAT_DEFAULT_BOX: Box = { x: 1440, y: 80, w: 420, h: 900 }
export const CHAT_MIN_SIZE = 160

const DEFAULT_TAKO: Required<TakoRaw> = {
  name: 'Budi Santoso',
  amount: 'Rp 50.000',
  duration: '8',
  message: 'Semangat terus! Karyanya keren.',
  songTitle: 'Midnight City',
  songArtist: 'M83',
  songRequester: 'Budi Santoso',
  songDuration: '244',
  songProgress: '34',
  title: '',
  stepTitle: 'Lighting Setup',
  stepIndex: '2',
  stepCount: '4',
  overallPercentage: '34',
  timerMinutes: '45'
}

const TAKO_PREVIEW_DETAILS: Record<string, string> = {
  [TAKO_SONG]: 'lagu, requester, progress, dan antrian',
  [TAKO_MILESTONE]: 'progres donasi, langkah, dan persentase',
  [TAKO_TIMER]: 'hitung mundur, status, dan tambahan waktu',
  [TAKO_LEADERBOARD]: 'ranking donatur, badge, dan nominal'
}

const DEFAULT_CHAT_ID = 'KJ9ElIKCFxc'

const CROP_PROP: Record<CropKey, keyof SourceCrop> = {
  cropLeft: 'left',
  cropTop: 'top',
  cropRight: 'right',
  cropBottom: 'bottom'
}

const chatCssCache = new Map<string, string>()
const takoTemplateCache = new Map<string, string>()
const supportCache = new Map<string, ParamKey[] | false>()
let supportLoadingPath = ''

export function absoluteUrl(relative: string): string {
  try {
    return new URL(relative, window.location.href).href
  } catch {
    return relative
  }
}

export function emptyParamValues(): Record<ParamKey, string> {
  const out = {} as Record<ParamKey, string>
  for (const key of PARAMS) out[key] = ''
  return out
}

function newSceneId(): string {
  return 'sc' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}

async function fetchText(path: string): Promise<string> {
  const response = await fetch(path, { cache: 'no-store' })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  return response.text()
}

export async function getChatCss(path: string): Promise<string> {
  const cached = chatCssCache.get(path)
  if (cached !== undefined) return cached
  const css = await fetchText(path)
  chatCssCache.set(path, css)
  return css
}

export async function getTakoTemplate(path: string): Promise<string> {
  const cached = takoTemplateCache.get(path)
  if (cached !== undefined) return cached
  const template = await fetchText(path)
  takoTemplateCache.set(path, template)
  return template
}

function youtubeChatUrl(source: Pick<CanvasSource, 'values' | 'file'>, fallbackChatId: string): string {
  const raw = source.values?.chatId
  const id = (raw != null ? String(raw) : fallbackChatId).trim()
  const base = id
    ? 'https://www.youtube.com/live_chat?is_popout=1&v=' + encodeURIComponent(id)
    : 'https://www.youtube.com/live_chat?is_popout=1&v=VIDEO_ID'
  return /dark/i.test(source.file) ? base + '&dark_theme=1' : base
}

function sanitizeSource(
  raw: unknown,
  model: CanvasModel,
  defaultChatId: string
): CanvasSource | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const kind = item.kind
  if (typeof item.id !== 'string' || (kind !== 'scene' && kind !== 'chat' && kind !== 'tako')) {
    return null
  }

  let theme = findTheme(typeof item.theme === 'string' ? item.theme : '')
  let file = typeof item.file === 'string' ? item.file : ''

  if (kind === 'scene') {
    if (!theme.scenes.some((scene) => scene.file === file)) {
      file = theme.scenes[0]?.file ?? 'starting.html'
    }
  } else if (kind === 'chat') {
    theme = themeHasChat(theme) ? theme : firstChatTheme()
    const styles = themeChatStyles(theme)
    if (!styles.some((style) => style.file === file)) file = styles[0]?.file ?? ''
  } else {
    theme = themeHasTako(theme) ? theme : firstTakoTheme()
    const overlays = themeTakoOverlays(theme)
    if (!overlays.some((overlay) => overlay.file === file)) file = overlays[0]?.file ?? TAKO_ALERT
  }

  const values =
    item.values && typeof item.values === 'object'
      ? { ...(item.values as Record<string, string>) }
      : {}
  if (kind === 'chat' && values.chatId == null) values.chatId = defaultChatId

  const box = clampBox(
    {
      x: Number.isFinite(item.x) ? Number(item.x) : 0,
      y: Number.isFinite(item.y) ? Number(item.y) : 0,
      w: Number.isFinite(item.w) ? Number(item.w) : model.width,
      h: Number.isFinite(item.h) ? Number(item.h) : model.height
    },
    model
  )

  const crop = cropOf({
    cropLeft: Number(item.cropLeft),
    cropTop: Number(item.cropTop),
    cropRight: Number(item.cropRight),
    cropBottom: Number(item.cropBottom)
  })
  crop.left = Math.min(crop.left, model.width)
  crop.right = Math.min(crop.right, model.width)
  crop.top = Math.min(crop.top, model.height)
  crop.bottom = Math.min(crop.bottom, model.height)

  const options = defaultSourceOptions(kind)

  return {
    id: item.id,
    sourceId:
      typeof item.sourceId === 'string' && item.sourceId ? item.sourceId : item.id,
    kind,
    label:
      typeof item.label === 'string' && item.label.trim()
        ? item.label
        : kindLabel(kind) + ' · ' + theme.id,
    theme: theme.id,
    file,
    values,
    z: Number.isFinite(item.z) ? Number(item.z) : 1,
    visible: item.visible !== false,
    locked: Boolean(item.locked),
    ...box,
    cropLeft: crop.left,
    cropTop: crop.top,
    cropRight: crop.right,
    cropBottom: crop.bottom,
    controlAudio:
      typeof item.controlAudio === 'boolean' ? item.controlAudio : options.controlAudio,
    shutdown: typeof item.shutdown === 'boolean' ? item.shutdown : options.shutdown,
    refreshWhenActive:
      typeof item.refreshWhenActive === 'boolean'
        ? item.refreshWhenActive
        : options.refreshWhenActive
  }
}

/**
 * Satu source OBS bisa muncul sebagai scene item di beberapa scene. Saat
 * memuat project, samakan konfigurasi semua item dengan kemunculan pertama
 * supaya data lama atau file yang diedit manual tidak membuat definisi berbeda.
 */
function normalizeSharedSources(scenes: CanvasScene[]): void {
  const firstByKey = new Map<string, CanvasSource>()
  for (const scene of scenes) {
    for (const source of scene.sources) {
      const key = sourceKey(source)
      source.sourceId = key
      const canonical = firstByKey.get(key)
      if (!canonical) {
        firstByKey.set(key, source)
        continue
      }
      source.kind = canonical.kind
      source.label = canonical.label
      source.theme = canonical.theme
      source.file = canonical.file
      source.values = { ...canonical.values }
      source.controlAudio = canonical.controlAudio
      source.shutdown = canonical.shutdown
      source.refreshWhenActive = canonical.refreshWhenActive
    }
  }
}

function paintCanvasElement(el: HTMLElement): Promise<void> {
  return new Promise((resolve) => {
    if (typeof el.animate !== 'function') {
      resolve()
      return
    }
    const animation = el.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 1 })
    animation.finished.then(() => resolve(), () => resolve())
  })
}

class BuilderState {
  // ---------------------------------------------------------------- umum
  mode = $state<Mode>('scene')
  themeId = $state('')
  file = $state('')
  values = $state<Record<ParamKey, string>>(emptyParamValues())
  tako = $state<Required<TakoRaw>>({ ...DEFAULT_TAKO })
  chatId = $state(DEFAULT_CHAT_ID)
  chatBackdrop = $state('')
  chatBox = $state<Box>({ ...CHAT_DEFAULT_BOX })

  note = $state('')
  loadState = $state<LoadState>('idle')
  loadError = $state('')
  takoTemplate = $state('')
  takoHtml = $state('')
  chatCss = $state('')
  chatHtml = $state('')
  refreshToken = $state(0)
  stageWidth = $state(960)
  copyFlash = $state('')

  support = $state<{ path: string; supported: ParamKey[] | null; error: boolean; loading: boolean }>({
    path: '',
    supported: null,
    error: false,
    loading: false
  })
  /** Fallback opsi tema dari HTML yang di-fetch saat file belum ada di manifest. */
  fetchedThemeOptions = $state<Record<string, string[]>>({})

  // ---------------------------------------------------------------- canvas
  orientation = $state<CanvasOrientation>('landscape')
  canvasBackdrop = $state('')
  scenes = $state<CanvasScene[]>([])
  activeSceneId = $state<string | null>(null)
  selectedId = $state<string | null>(null)
  exportStatus = $state<{ text: string; warn: boolean }>({ text: '', warn: false })
  exporting = $state(false)

  private initialized = false
  private takoToken = 0
  private chatToken = 0
  private copyTimer: ReturnType<typeof setTimeout> | null = null

  // ---------------------------------------------------------------- getter
  get activeCanvasScene(): CanvasScene | null {
    return pickActiveScene(this.scenes, this.activeSceneId)
  }

  get sources(): CanvasSource[] {
    return this.activeCanvasScene?.sources ?? []
  }

  get selectedSource(): CanvasSource | null {
    return sourceById(this.sources, this.selectedId)
  }

  get selectedKind(): SourceKind | null {
    return this.selectedSource?.kind ?? null
  }

  get editorKind(): SourceKind {
    if (this.mode !== 'canvas') return this.mode
    return this.selectedSource?.kind ?? 'scene'
  }

  get model(): CanvasModel {
    return canvasModel(this.orientation)
  }

  get canvasScale(): number {
    return (this.stageWidth || 960) / this.model.width
  }

  get activeScenePath(): string {
    return this.file ? this.themeId + '/' + this.file : this.themeId
  }

  get paletteOptions(): readonly string[] {
    const path = this.themeId + '/' + this.file
    const fetched = this.fetchedThemeOptions[path]
    if (fetched?.length) return fetched
    return themeList(findTheme(this.themeId), this.file)
  }

  get folderOptions(): ThemeEntry[] {
    const kind = this.editorKind
    if (kind === 'tako') return THEMES.filter(themeHasTako)
    if (kind === 'chat') return THEMES.filter(themeHasChat)
    return THEMES
  }

  get sceneOptions(): Array<{ value: string; label: string }> {
    const theme = findTheme(this.themeId)
    const kind = this.editorKind
    if (kind === 'tako') {
      return themeTakoOverlays(theme).map((overlay) => ({
        value: overlay.file,
        label: overlay.label + ' — ' + overlay.file
      }))
    }
    if (kind === 'chat') {
      return themeChatStyles(theme).map((extra) => ({
        value: extra.file,
        label: extra.label + ' — ' + extra.file
      }))
    }
    return theme.scenes.map((scene) => ({
      value: scene.file,
      label: scene.label + ' — ' + scene.file
    }))
  }

  get sceneMeta() {
    const theme = findTheme(this.themeId)
    return theme.scenes.find((scene) => scene.file === this.file) ?? null
  }

  get currentValues(): Record<ParamKey, string> {
    if (this.mode === 'canvas' && this.selectedSource?.kind === 'scene') {
      return { ...emptyParamValues(), ...this.selectedSource.values }
    }
    return this.values
  }

  get isEndingScene(): boolean {
    return /ending/i.test(this.file)
  }

  get scenePreviewUrl(): string {
    return sceneUrl(this.themeId, this.file, this.values)
  }

  get urlText(): string {
    if (this.mode === 'canvas') {
      const source = this.selectedSource
      if (!source) return 'canvas'
      if (source.kind === 'scene') return sceneUrl(source.theme, source.file, source.values)
      return source.theme + '/' + source.file
    }
    if (this.mode === 'tako' || this.mode === 'chat') {
      return this.file ? this.themeId + '/' + this.file : this.themeId
    }
    return this.scenePreviewUrl
  }

  get copyLabel(): string {
    const kind = this.mode === 'canvas' ? this.editorKind : this.mode
    if (kind === 'tako') return 'Copy template'
    if (kind === 'chat') return 'Copy CSS'
    return 'Copy URL'
  }

  get noteText(): string {
    if (this.mode === 'scene') return this.sceneNotes()
    if (this.mode === 'tako') {
      if (this.loadState === 'loading') return 'Memuat ' + this.activeScenePath + ' …'
      if (this.loadState === 'error') {
        return (
          'Gagal memuat ' + this.activeScenePath + ' (' + this.loadError + '). ' +
          'Jalankan builder lewat server lokal (bukan file://) agar fetch bisa membaca file.'
        )
      }
      const detail = TAKO_PREVIEW_DETAILS[this.file] ?? 'placeholder {{...}}'
      return (
        'Preview ' + takoOverlayLabel(this.file) + ' ' + this.themeId +
        ' (800×800) dengan data dummy — ' + detail + ' diisi otomatis. Tombol Copy ' +
        'menyalin template asli (placeholder utuh) untuk ditempel ke dashboard Tako.'
      )
    }
    if (this.mode === 'chat') {
      if (this.loadState === 'loading') return 'Memuat ' + this.activeScenePath + ' …'
      if (this.loadState === 'error') {
        return (
          'Gagal memuat ' + this.activeScenePath + ' (' + this.loadError + '). ' +
          'Jalankan builder lewat server lokal (bukan file://) agar fetch bisa membaca file.'
        )
      }
      if (!this.file) return 'Tema ini belum punya stylesheet live chat untuk dipratinjau.'
      return (
        'Preview ' + this.activeScenePath + ' pada markup live chat tiruan — regular, member, ' +
        'moderator, owner, Super Chat, dan notifikasi membership. Latar kotak-kotak ' +
        'berarti transparan (sesuai browser source OBS). Tombol Copy menyalin isi CSS ' +
        'untuk ditempel ke kolom Custom CSS.'
      )
    }

    const source = this.selectedSource
    if (!source) {
      const scene = this.activeCanvasScene
      return scene
        ? 'Scene "' + scene.name + '" belum punya source. Tambahkan Overlay, Live chat, atau Tako.'
        : 'Belum ada scene. Tambahkan scene dulu.'
    }
    if (source.kind === 'scene') return this.sceneNotes(source.values)
    if (source.kind === 'tako') {
      return (
        'Source Tako ' + source.theme + '/' + source.file +
        ' — placeholder diisi data dummy. Atur posisi atau ukuran lewat panel source.'
      )
    }
    return (
      'Source live chat ' + source.theme + '/' + source.file +
      ' — stylesheet tema ditempel ke markup chat tiruan. Atur posisi atau ukuran lewat panel source.'
    )
  }

  get supportWarning(): { hidden: boolean; text: string } {
    if (this.editorKind !== 'scene') return { hidden: true, text: '' }
    if (this.support.loading) return { hidden: true, text: '' }
    if (this.support.error) {
      return {
        hidden: false,
        text:
          'Peringatan parameter tidak aktif: ' + this.support.path + ' tidak bisa dibaca. ' +
          'Jalankan halaman lewat server lokal agar builder bisa memeriksa parameter yang dipakai overlay.'
      }
    }
    const supported = this.support.supported
    if (!supported) return { hidden: true, text: '' }
    const missing = PARAMS.filter((key) => !supported.includes(key))
    if (!missing.length) return { hidden: true, text: '' }

    const values = this.currentValues
    const filled = missing.filter((key) => normalizeParamValue(key, values[key]))
    let text =
      'Overlay ini membaca ' + supported.length + '/' + PARAMS.length + ' parameter baku. ' +
      'Tidak dipakai: ' + missing.join(', ') + ' — field bergaris putus-putus diabaikan.'
    if (filled.length) {
      text += ' Nilai yang sudah kamu isi (' + filled.join(', ') + ') tidak berpengaruh di overlay ini.'
    }
    return { hidden: false, text }
  }

  get chatLiveUrl(): string {
    return liveChatUrl(this.chatId)
  }

  get chatBoxStyle(): string {
    const scale = this.stageWidth / CHAT_CANVAS.width
    return (
      'left:' + this.chatBox.x * scale + 'px;' +
      'top:' + this.chatBox.y * scale + 'px;' +
      'width:' + this.chatBox.w * scale + 'px;' +
      'height:' + this.chatBox.h * scale + 'px'
    )
  }

  get chatFrameStyle(): string {
    const scale = this.stageWidth / CHAT_CANVAS.width
    return (
      'left:' + this.chatBox.x * scale + 'px;' +
      'top:' + this.chatBox.y * scale + 'px;' +
      'width:' + this.chatBox.w + 'px;' +
      'height:' + this.chatBox.h + 'px;' +
      'transform:scale(' + scale + ');transform-origin:top left'
    )
  }

  get gallery(): Array<{ theme: ThemeEntry; item: GalleryItem }> {
    const out: Array<{ theme: ThemeEntry; item: GalleryItem }> = []
    for (const theme of THEMES) {
      for (const item of itemsOf(theme)) out.push({ theme, item })
    }
    return out
  }

  get sourceTotal(): number {
    return this.scenes.reduce((total, scene) => total + scene.sources.length, 0)
  }

  get uniqueSourceTotal(): number {
    const keys = new Set<string>()
    for (const scene of this.scenes) {
      for (const source of scene.sources) keys.add(sourceKey(source))
    }
    return keys.size
  }

  get canvasCountText(): string {
    return this.scenes.length + ' scene · ' + this.sourceTotal + ' item · ' +
      this.uniqueSourceTotal + ' source'
  }

  get referenceSources(): Array<{
    sourceId: string
    label: string
    kind: SourceKind
    theme: string
    file: string
    sceneNames: string[]
    inActiveScene: boolean
  }> {
    const entries = new Map<string, {
      sourceId: string
      label: string
      kind: SourceKind
      theme: string
      file: string
      sceneNames: string[]
      inActiveScene: boolean
    }>()
    for (const scene of this.scenes) {
      for (const source of scene.sources) {
        const key = sourceKey(source)
        let entry = entries.get(key)
        if (!entry) {
          entry = {
            sourceId: key,
            label: source.label,
            kind: source.kind,
            theme: source.theme,
            file: source.file,
            sceneNames: [],
            inActiveScene: false
          }
          entries.set(key, entry)
        }
        if (!entry.sceneNames.includes(scene.name)) entry.sceneNames.push(scene.name)
        if (scene.id === this.activeSceneId) entry.inActiveScene = true
      }
    }
    return [...entries.values()]
  }

  sharedCount(source: Pick<CanvasSource, 'id' | 'sourceId'>): number {
    const key = sourceKey(source)
    return this.scenes.reduce(
      (total, scene) =>
        total + scene.sources.filter((item) => sourceKey(item) === key).length,
      0
    )
  }

  get selectedSharedCount(): number {
    return this.selectedSource ? this.sharedCount(this.selectedSource) : 0
  }

  get exportDisabled(): boolean {
    return this.sourceTotal === 0 || this.exporting
  }

  // ---------------------------------------------------------------- init
  init(): void {
    if (this.initialized) return
    this.initialized = true
    const initialTheme = findTheme('jadenbahtera')
    this.themeId = initialTheme.id
    this.file = initialTheme.scenes[0]?.file ?? 'starting.html'
    this.values = emptyParamValues()
    this.normalizePalette(initialTheme)
    this.readCanvas()
    this.ensureCanvas()
  }

  private normalizePalette(theme: ThemeEntry): void {
    const list = themeList(theme, this.file)
    const current = (this.values.theme || '').toLowerCase()
    if (!current || list.indexOf(current) <= 0) this.values.theme = ''
  }

  // ---------------------------------------------------------------- mode
  setMode(mode: Mode): void {
    if (this.mode === mode) return
    this.mode = mode
    this.loadState = 'idle'
    this.loadError = ''
    this.support = { path: '', supported: null, error: false, loading: false }

    if (mode === 'canvas') {
      this.ensureCanvas()
      if (!this.selectedSource && this.sources.length) {
        const top = orderedByLayer(this.sources)[0]
        this.selectSource(top ? top.id : null)
      } else {
        this.syncEditorFromSource(this.selectedSource)
      }
      this.save()
      return
    }

    if (mode === 'tako') {
      const wanted = themeHasTako(findTheme(this.themeId)) ? findTheme(this.themeId) : firstTakoTheme()
      this.setScene(wanted.id, this.file)
      return
    }
    if (mode === 'chat') {
      const wanted = themeHasChat(findTheme(this.themeId)) ? findTheme(this.themeId) : firstChatTheme()
      this.setScene(wanted.id, '')
      return
    }
    this.setScene(findTheme(this.themeId).id, '')
  }

  setScene(themeId: string, file: string): void {
    const theme = findTheme(themeId)

    if (this.mode === 'canvas') {
      const source = this.selectedSource
      if (!source) return
      this.applyThemeAndFileToSource(source, theme, file)
      this.themeId = source.theme
      this.file = source.file
      if (source.kind === 'scene') this.normalizePalette(theme)
      this.save()
      return
    }

    if (this.mode === 'tako') {
      const overlays = themeTakoOverlays(theme)
      const match = overlays.some((overlay) => overlay.file === file)
      this.themeId = theme.id
      this.file = match ? file : overlays[0]?.file ?? TAKO_ALERT
      return
    }

    if (this.mode === 'chat') {
      const styles = themeChatStyles(theme)
      const match = styles.some((style) => style.file === file)
      this.themeId = theme.id
      this.file = match ? file : styles[0]?.file ?? ''
      return
    }

    const match = theme.scenes.some((scene) => scene.file === file)
    this.themeId = theme.id
    this.file = match ? file : theme.scenes[0]?.file ?? 'starting.html'
    this.normalizePalette(theme)
  }

  private applyThemeAndFileToSource(source: CanvasSource, theme: ThemeEntry, file: string): void {
    let nextFile = file
    if (source.kind === 'scene') {
      const match = theme.scenes.some((scene) => scene.file === file)
      nextFile = match ? file : theme.scenes[0]?.file ?? 'starting.html'
    } else if (source.kind === 'chat') {
      const styles = themeChatStyles(theme)
      nextFile = styles.some((style) => style.file === file)
        ? file
        : styles[0]?.file ?? ''
    } else {
      const overlays = themeTakoOverlays(theme)
      nextFile = overlays.some((overlay) => overlay.file === file)
        ? file
        : overlays[0]?.file ?? TAKO_ALERT
    }
    for (const item of this.sourceReferences(source)) {
      item.theme = theme.id
      item.file = nextFile
      item.label = canvasSourceLabel(item.kind, theme, nextFile)
    }
  }

  applyPreset(name: string): void {
    if (name === 'tako') {
      this.setMode('tako')
      return
    }
    const presets: Record<string, { file: string; values: Partial<ParamValues>; focus?: ParamKey }> = {
      countdown: {
        file: 'starting.html',
        values: {
          streamer: 'JadenBahtera',
          ig: 'jadenbahtera',
          tt: 'jadenbahtera',
          yt: 'jadenbahtera',
          minus: '10'
        }
      },
      cutout: {
        file: 'starting.html',
        values: { streamer: 'JadenBahtera', chat: 'box', chatBg: 'transparent' }
      },
      youtube: {
        file: 'starting.html',
        values: { streamer: 'JadenBahtera', chatCrop: '1' },
        focus: 'chatId'
      },
      outtro: {
        file: 'ending.html',
        values: { streamer: 'JadenBahtera', theme: 'dark', chat: 'off', minus: '3' }
      }
    }
    const preset = presets[name]
    if (!preset) return

    if (this.mode !== 'scene') this.setMode('scene')
    this.values = emptyParamValues()
    this.values = { ...this.values, ...preset.values }

    const theme = findTheme(this.themeId)
    const target = theme.scenes.some((scene) => scene.file === preset.file)
      ? preset.file
      : this.file
    this.setScene(theme.id, target)
    this.refreshToken++
    if (preset.focus) {
      setTimeout(() => {
        document.getElementById('p-' + preset.focus)?.focus()
      }, 0)
    }
  }

  // ---------------------------------------------------------------- catatan
  private sceneNotes(values: Record<ParamKey, string> = this.values): string {
    return builderNotes({
      chat: values.chat,
      chatId: values.chatId,
      chatBg: values.chatBg,
      chatCrop: values.chatCrop,
      media: values.media,
      mediaAudio: values.mediaAudio,
      minus: values.minus,
      themeIsDark: themeIsDark(findTheme(this.themeId), values.theme || themeList(findTheme(this.themeId), this.file)[0]),
      isEndingScene: this.isEndingScene
    }).join(' ')
  }

  // ---------------------------------------------------------------- preview
  refresh(): void {
    this.refreshToken++
    this.loadState = 'idle'
    this.loadError = ''
    if (this.mode === 'tako') this.loadTakoTemplate()
    if (this.mode === 'chat') this.loadChatPreview()
    if (this.mode === 'scene') this.loadState = 'ready'
  }

  async loadTakoTemplate(): Promise<void> {
    const path = this.activeScenePath
    const token = ++this.takoToken
    this.loadState = 'loading'
    this.loadError = ''
    try {
      const template = await getTakoTemplate(path)
      if (token !== this.takoToken) return
      this.takoTemplate = template
      this.renderTakoHtml(template, this.themeId)
      this.loadState = 'ready'
    } catch (error) {
      if (token !== this.takoToken) return
      this.takoTemplate = ''
      this.takoHtml = ''
      this.loadError = error instanceof Error ? error.message : String(error)
      this.loadState = 'error'
    }
  }

  renderTakoHtml(template: string, themeId: string): void {
    this.takoHtml = template
      ? withBase(
          fillTako(template, takoValuesFromRaw(this.tako, this.file)),
          absoluteUrl(themeId + '/tako/')
        )
      : ''
  }

  async loadChatPreview(): Promise<void> {
    if (!this.file) {
      this.chatCss = ''
      this.chatHtml = ''
      this.loadState = 'ready'
      return
    }
    const path = this.activeScenePath
    const token = ++this.chatToken
    this.loadState = 'loading'
    this.loadError = ''
    try {
      const css = await getChatCss(path)
      if (token !== this.chatToken) return
      this.chatCss = css
      this.chatHtml = chatPreviewHtml(css, this.themeId)
      this.loadState = 'ready'
    } catch (error) {
      if (token !== this.chatToken) return
      this.chatCss = ''
      this.chatHtml = ''
      this.loadError = error instanceof Error ? error.message : String(error)
      this.loadState = 'error'
    }
  }

  // ---------------------------------------------------------------- support
  ensureSupport(): void {
    if (this.editorKind !== 'scene') {
      this.support = { path: '', supported: null, error: false, loading: false }
      return
    }
    const path = this.mode === 'canvas' && this.selectedSource
      ? this.selectedSource.theme + '/' + this.selectedSource.file
      : this.activeScenePath

    const cached = supportCache.get(path)
    if (cached !== undefined) {
      if (cached === false) {
        this.support = { path, supported: null, error: true, loading: false }
      } else {
        this.support = { path, supported: cached, error: false, loading: false }
      }
      return
    }

    const manifest = MANIFEST_PARAM_SUPPORT[path]
    if (manifest) {
      const supported = manifest as ParamKey[]
      supportCache.set(path, supported)
      this.support = { path, supported, error: false, loading: false }
      return
    }

    if (supportLoadingPath === path) return
    supportLoadingPath = path
    this.support = { path, supported: null, error: false, loading: true }

    fetch(path, { cache: 'no-store' })
      .then((response) => {
        if (!response.ok) throw new Error('HTTP ' + response.status)
        return response.text()
      })
      .then((html) => {
        const supported = detectParamSupport(html)
        const options = detectThemeOptions(html)
        supportCache.set(path, supported)
        if (options.length) {
          this.fetchedThemeOptions = { ...this.fetchedThemeOptions, [path]: options }
        }
        if (supportLoadingPath === path) supportLoadingPath = ''
        if (this.support.path === path) {
          this.support = { path, supported, error: false, loading: false }
        }
      })
      .catch(() => {
        supportCache.set(path, false)
        if (supportLoadingPath === path) supportLoadingPath = ''
        if (this.support.path === path) {
          this.support = { path, supported: null, error: true, loading: false }
        }
      })
  }

  isUnsupported(key: ParamKey): boolean {
    const supported = this.support.supported
    return !!supported && !this.support.loading && !this.support.error && !supported.includes(key)
  }

  // ---------------------------------------------------------------- copy
  async copyValue(): Promise<string> {
    if (this.mode === 'canvas') {
      const source = this.selectedSource
      if (!source) return ''
      if (source.kind === 'scene') {
        return absoluteUrl(sceneUrl(source.theme, source.file, source.values))
      }
      if (source.kind === 'chat') {
        if (!source.file) return ''
        try {
          return await getChatCss(source.theme + '/' + source.file)
        } catch {
          return ''
        }
      }
      try {
        return await getTakoTemplate(source.theme + '/' + source.file)
      } catch {
        return ''
      }
    }

    if (this.mode === 'tako') {
      try {
        return await getTakoTemplate(this.activeScenePath)
      } catch {
        return ''
      }
    }
    if (this.mode === 'chat') {
      if (!this.file) return ''
      try {
        return await getChatCss(this.activeScenePath)
      } catch {
        return ''
      }
    }
    return absoluteUrl(this.scenePreviewUrl)
  }

  async openTarget(): Promise<string> {
    if (this.mode === 'scene') return absoluteUrl(this.scenePreviewUrl)

    if (this.mode === 'tako' || (this.mode === 'canvas' && this.selectedSource?.kind === 'tako')) {
      const source = this.mode === 'canvas' ? this.selectedSource : null
      const theme = source ? source.theme : this.themeId
      const file = source ? source.file : this.file
      try {
        const template = await getTakoTemplate(theme + '/' + file)
        const raw = source ? source.values : this.tako
        const filled = withBase(
          fillTako(template, takoValuesFromRaw(raw, file)),
          absoluteUrl(theme + '/tako/')
        )
        return this.blobUrl(filled)
      } catch {
        return ''
      }
    }

    if (this.mode === 'chat' || (this.mode === 'canvas' && this.selectedSource?.kind === 'chat')) {
      const source = this.mode === 'canvas' ? this.selectedSource : null
      const theme = source ? source.theme : this.themeId
      const file = source ? source.file : this.file
      if (!file) return ''
      try {
        const css = await getChatCss(theme + '/' + file)
        return this.blobUrl(chatPreviewHtml(css, theme))
      } catch {
        return ''
      }
    }

    const source = this.selectedSource
    if (source?.kind === 'scene') return absoluteUrl(sceneUrl(source.theme, source.file, source.values))
    return ''
  }

  private blobUrl(html: string): string {
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }))
    setTimeout(() => URL.revokeObjectURL(url), 300000)
    return url
  }

  flashCopy(label: string): void {
    this.copyFlash = label
    if (this.copyTimer) clearTimeout(this.copyTimer)
    this.copyTimer = setTimeout(() => {
      this.copyFlash = ''
    }, 1200)
  }

  // ---------------------------------------------------------------- chat box
  setChatBox(next: Partial<Box>): void {
    const box = clampBox({ ...this.chatBox, ...next }, CHAT_CANVAS, CHAT_MIN_SIZE)
    this.chatBox = box
  }

  resetChatBox(): void {
    this.chatBox = { ...CHAT_DEFAULT_BOX }
  }

  // ---------------------------------------------------------------- gallery
  showPreview(mode: Mode, themeId: string, file: string): void {
    this.mode = mode
    this.loadState = 'idle'
    this.setScene(themeId, file)
    this.refresh()
  }

  // ---------------------------------------------------------------- canvas state
  ensureCanvas(): void {
    if (!this.scenes.length) {
      const scene = createScene('Scene 1', newSceneId())
      this.scenes = [scene]
      this.activeSceneId = scene.id
      this.selectedId = null
    }
    if (!sceneById(this.scenes, this.activeSceneId)) {
      this.activeSceneId = this.scenes[0]?.id ?? null
    }
    if (this.selectedId && !sourceById(this.sources, this.selectedId)) {
      this.selectedId = null
    }
  }

  private readCanvas(): void {
    try {
      const read = (key: string): Record<string, unknown> | null => {
        try {
          return JSON.parse(localStorage.getItem(key) || 'null') as Record<
            string,
            unknown
          > | null
        } catch {
          return null
        }
      }

      let stored: Record<string, unknown> | null = null
      let project: Record<string, unknown> | null = null
      for (const key of [STORAGE_KEY, PREVIOUS_STORAGE_KEY]) {
        const candidate = read(key)
        if (candidate && Array.isArray(candidate.scenes)) {
          stored = candidate
          project = candidate
          break
        }
      }

      let migrated: Record<string, unknown> | null = null
      if (!stored) {
        const legacy = read(LEGACY_STORAGE_KEY)
        if (legacy && Array.isArray(legacy.sources)) {
          stored = legacy
          migrated = legacy
        }
      }
      if (!stored) return

      if (stored.orientation === 'portrait' || stored.orientation === 'landscape') {
        this.orientation = stored.orientation
      }
      if (typeof stored.backdrop === 'string') this.canvasBackdrop = stored.backdrop
      const model = this.model

      let scenes: CanvasScene[] = []
      if (project) {
        const list = project.scenes as unknown[]
        list.forEach((rawScene, index) => {
          if (!rawScene || typeof rawScene !== 'object') return
          const entry = rawScene as Record<string, unknown>
          const sources = Array.isArray(entry.sources)
            ? (entry.sources
                .map((item) => sanitizeSource(item, model, this.chatId))
                .filter(Boolean) as CanvasSource[])
            : []
          sources.forEach((source) => clampBox(source, model))
          scenes.push({
            id: typeof entry.id === 'string' && entry.id ? entry.id : newSceneId(),
            name:
              typeof entry.name === 'string' && entry.name.trim()
                ? entry.name.trim()
                : 'Scene ' + (index + 1),
            sources
          })
        })
      } else {
        const legacySources = Array.isArray(migrated?.sources)
          ? (migrated?.sources as unknown[])
          : []
        const sources = legacySources
          .map((item) => sanitizeSource(item, model, this.chatId))
          .filter(Boolean) as CanvasSource[]
        sources.forEach((source) => clampBox(source, model))
        scenes = [createScene('Scene 1', newSceneId(), sources)]
      }

      if (!scenes.length) return
      normalizeSharedSources(scenes)
      this.scenes = scenes
      const active = typeof stored.activeSceneId === 'string' ? stored.activeSceneId : null
      this.activeSceneId = sceneById(scenes, active)?.id ?? scenes[0].id
      const selected = typeof stored.selectedId === 'string' ? stored.selectedId : null
      if (selected && sourceById(this.sources, selected)) {
        this.selectedId = selected
      } else if (this.sources.length) {
        this.selectedId = this.sources[this.sources.length - 1].id
      }
    } catch {
      // localStorage rusak: mulai dari scene kosong.
    }
  }

  save(): void {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          version: 4,
          orientation: this.orientation,
          backdrop: this.canvasBackdrop,
          activeSceneId: this.activeSceneId,
          selectedId: this.selectedId,
          scenes: this.scenes.map((scene) => ({
            id: scene.id,
            name: scene.name,
            sources: scene.sources.map((source) => ({
              id: source.id,
              sourceId: sourceKey(source),
              kind: source.kind,
              label: source.label,
              theme: source.theme,
              file: source.file,
              values: source.values,
              x: source.x,
              y: source.y,
              w: source.w,
              h: source.h,
              z: source.z,
              visible: source.visible,
              locked: source.locked,
              cropLeft: source.cropLeft ?? 0,
              cropTop: source.cropTop ?? 0,
              cropRight: source.cropRight ?? 0,
              cropBottom: source.cropBottom ?? 0,
              controlAudio: source.controlAudio ?? false,
              shutdown: source.shutdown ?? false,
              refreshWhenActive: source.refreshWhenActive ?? false
            }))
          }))
        })
      )
    } catch {
      // Storage penuh/diblokir: state tetap jalan di memori.
    }
  }

  // ---------------------------------------------------------------- scene CRUD
  switchScene(id: string): void {
    const scene = sceneById(this.scenes, id)
    if (!scene) return
    this.activeSceneId = scene.id
    this.selectedId = null
    const top = orderedByLayer(scene.sources)[0]
    if (top) this.selectedId = top.id
    this.syncEditorFromSource(this.selectedSource)
    this.save()
  }

  addScene(): void {
    const scene = createScene(uniqueSceneName(this.scenes, 'Scene ' + (this.scenes.length + 1)), newSceneId())
    this.scenes = [...this.scenes, scene]
    this.switchScene(scene.id)
  }

  duplicateActiveScene(): void {
    const scene = this.activeCanvasScene
    if (!scene) return
    const copyId = newSceneId()
    this.scenes = duplicateScene(this.scenes, scene.id, {
      sceneId: copyId,
      sourceId: () => newSourceId()
    })
    this.switchScene(copyId)
  }

  removeActiveScene(): void {
    const scene = this.activeCanvasScene
    if (!scene) return
    if (this.scenes.length <= 1) {
      // OBS selalu punya minimal satu scene: kosongkan, jangan hapus.
      scene.sources = []
      this.selectedId = null
      this.save()
      return
    }
    const index = this.scenes.indexOf(scene)
    this.scenes = this.scenes.filter((entry) => entry.id !== scene.id)
    const next = this.scenes[Math.max(0, index - 1)]
    if (next) this.switchScene(next.id)
  }

  moveActiveScene(direction: number): void {
    const scene = this.activeCanvasScene
    if (!scene) return
    this.scenes = moveScene(this.scenes, scene.id, direction)
    this.save()
  }

  renameScene(name: string): void {
    const scene = this.activeCanvasScene
    if (!scene) return
    scene.name = name
    this.save()
  }

  commitSceneName(): void {
    const scene = this.activeCanvasScene
    if (!scene) return
    const base = scene.name.trim() || 'Scene'
    const used = new Set(
      this.scenes
        .filter((entry) => entry.id !== scene.id)
        .map((entry) => entry.name.toLowerCase())
    )
    let name = base
    if (used.has(name.toLowerCase())) {
      let copy = 2
      while (used.has((base + ' ' + copy).toLowerCase())) copy++
      name = base + ' ' + copy
    }
    scene.name = name
    this.save()
  }

  // ---------------------------------------------------------------- source CRUD
  selectSource(id: string | null): void {
    if (id && !sourceById(this.sources, id)) return
    this.selectedId = id
    this.syncEditorFromSource(this.selectedSource)
    this.save()
  }

  private syncEditorFromSource(source: CanvasSource | null): void {
    if (!source) return
    this.themeId = source.theme
    this.file = source.file
    if (source.kind === 'scene') {
      this.values = { ...emptyParamValues(), ...(source.values as Record<ParamKey, string>) }
      this.normalizePalette(findTheme(source.theme))
    } else if (source.kind === 'tako') {
      this.tako = { ...DEFAULT_TAKO, ...(source.values as Required<TakoRaw>) }
    } else if (source.values?.chatId != null) {
      this.chatId = String(source.values.chatId)
    }
  }

  /** Semua scene item yang memakai definisi source yang sama. */
  private sourceReferences(source: CanvasSource): CanvasSource[] {
    const key = sourceKey(source)
    const out: CanvasSource[] = []
    for (const scene of this.scenes) {
      for (const item of scene.sources) {
        if (sourceKey(item) === key) out.push(item)
      }
    }
    return out
  }

  private patchSourceDefinition(source: CanvasSource, patch: (item: CanvasSource) => void): void {
    for (const item of this.sourceReferences(source)) patch(item)
    this.save()
  }

  addSource(kind: SourceKind, preset: Partial<Pick<CanvasSource, 'theme' | 'file'>> = {}): void {
    const scene = this.activeCanvasScene
    if (!scene) return
    const current = this.selectedSource
    const baseTheme = findTheme(preset.theme || current?.theme || this.themeId)
    const model = this.model

    let theme = baseTheme
    let file = preset.file || ''
    let values: Record<string, string> = {}

    if (kind === 'scene') {
      if (!file && current?.kind === 'scene' && current.file) file = current.file
      if (!file || !theme.scenes.some((sceneEntry) => sceneEntry.file === file)) {
        file = theme.scenes[0]?.file ?? 'starting.html'
      }
      values =
        current?.kind === 'scene'
          ? { ...(current.values || {}) }
          : (pickParamValues(this.values) as Record<string, string>)
    } else if (kind === 'chat') {
      theme = themeHasChat(theme) ? theme : firstChatTheme()
      const styles = themeChatStyles(theme)
      if (!file || !styles.some((style) => style.file === file)) file = styles[0]?.file ?? ''
      values = {
        chatId:
          current?.kind === 'chat' && current.values?.chatId
            ? current.values.chatId
            : this.chatId.trim()
      }
    } else {
      theme = themeHasTako(theme) ? theme : firstTakoTheme()
      const overlays = themeTakoOverlays(theme)
      if (!file || !overlays.some((overlay) => overlay.file === file)) {
        file = overlays[0]?.file ?? TAKO_ALERT
      }
      values = { ...(this.tako as unknown as Record<string, string>) }
    }

    const box = boxFor(kind, model)
    const id = newSourceId()
    const source: CanvasSource = {
      id,
      sourceId: id,
      kind,
      label: canvasSourceLabel(kind, theme, file),
      theme: theme.id,
      file,
      values,
      z: nextZ(scene.sources),
      visible: true,
      locked: false,
      ...defaultSourceOptions(kind),
      ...box
    }
    scene.sources.push(source)
    this.selectSource(source.id)
  }

  duplicateSource(id: string): void {
    const scene = this.activeCanvasScene
    const source = sourceById(this.sources, id)
    if (!scene || !source) return
    const box = clampBox(
      { x: source.x + 40, y: source.y + 40, w: source.w, h: source.h },
      this.model
    )
    const copy: CanvasSource = {
      ...source,
      ...box,
      id: newSourceId(),
      sourceId: newSourceId(),
      label: source.label + ' copy',
      values: JSON.parse(JSON.stringify(source.values || {})),
      z: nextZ(scene.sources),
      locked: false
    }
    scene.sources.push(copy)
    this.selectSource(copy.id)
  }

  /**
   * Tambahkan definisi source yang sudah ada sebagai scene item di scene aktif
   * (seperti Add Existing di OBS). Semua item berbagi sourceId sehingga OBS
   * hanya membuat satu browser source dan audionya tetap satu.
   */
  referenceSource(sourceId: string): void {
    const scene = this.activeCanvasScene
    if (!scene) return
    const existing = this.scenes
      .flatMap((entry) => entry.sources)
      .find((source) => sourceKey(source) === sourceId)
    if (!existing) return

    const already = scene.sources.find((source) => sourceKey(source) === sourceId)
    if (already) {
      this.selectSource(already.id)
      return
    }

    const box = clampBox(
      { x: existing.x + 40, y: existing.y + 40, w: existing.w, h: existing.h },
      this.model
    )
    const copy: CanvasSource = {
      ...existing,
      ...box,
      id: newSourceId(),
      sourceId,
      values: JSON.parse(JSON.stringify(existing.values || {})),
      z: nextZ(scene.sources),
      visible: true,
      locked: false
    }
    scene.sources.push(copy)
    this.selectSource(copy.id)
  }

  removeSource(id: string): void {
    const scene = this.activeCanvasScene
    if (!scene) return
    const index = scene.sources.findIndex((source) => source.id === id)
    if (index === -1) return
    scene.sources.splice(index, 1)
    if (this.selectedId === id) {
      const next = scene.sources[Math.max(0, index - 1)]
      this.selectSource(next ? next.id : null)
    } else {
      this.save()
    }
  }

  moveSourceLayer(id: string, direction: number): void {
    const scene = this.activeCanvasScene
    if (!scene) return
    scene.sources = moveLayer(scene.sources, id, direction)
    this.save()
  }

  updateSourceLabel(value: string): void {
    const source = this.selectedSource
    if (!source) return
    this.patchSourceDefinition(source, (item) => {
      item.label = value
    })
  }

  updateSourceBox(key: keyof Box, value: number): void {
    const source = this.selectedSource
    if (!source || !Number.isFinite(value)) return
    source[key] = value
    const box = clampBox(source, this.model)
    source.x = box.x
    source.y = box.y
    source.w = box.w
    source.h = box.h
    this.save()
  }

  setSourceCrop(key: CropKey, value: number): void {
    const source = this.selectedSource
    if (!source || !Number.isFinite(value)) return
    const current = cropOf(source)
    const prop = CROP_PROP[key]
    const next = Math.max(0, Math.round(value))
    const result = cropByDelta(
      source,
      { [prop]: next - current[prop] } as Partial<SourceCrop>,
      this.model
    )
    this.applySourceCrop(source, result)
  }

  resetSourceCrop(): void {
    const source = this.selectedSource
    if (!source) return
    const crop = cropOf(source)
    const result = cropByDelta(
      source,
      { left: -crop.left, top: -crop.top, right: -crop.right, bottom: -crop.bottom },
      this.model
    )
    this.applySourceCrop(source, result)
  }

  private applySourceCrop(source: CanvasSource, result: CroppedBox): void {
    source.x = result.x
    source.y = result.y
    source.w = result.w
    source.h = result.h
    source.cropLeft = result.cropLeft
    source.cropTop = result.cropTop
    source.cropRight = result.cropRight
    source.cropBottom = result.cropBottom
    this.save()
  }

  toggleSourceVisible(id: string): void {
    const source = sourceById(this.sources, id)
    if (!source) return
    source.visible = !source.visible
    this.save()
  }

  setSourceVisible(id: string, visible: boolean): void {
    const source = sourceById(this.sources, id)
    if (!source) return
    source.visible = visible
    this.save()
  }

  toggleSourceLocked(id: string): void {
    const source = sourceById(this.sources, id)
    if (!source) return
    source.locked = !source.locked
    this.save()
  }

  setSourceLocked(id: string, locked: boolean): void {
    const source = sourceById(this.sources, id)
    if (!source) return
    source.locked = locked
    this.save()
  }

  setSourceOption(key: SourceOptionKey, value: boolean): void {
    const source = this.selectedSource
    if (!source) return
    this.patchSourceDefinition(source, (item) => {
      item[key] = value
    })
  }

  updateSourceChatId(value: string): void {
    const source = this.selectedSource
    if (!source || source.kind !== 'chat') return
    this.patchSourceDefinition(source, (item) => {
      item.values = item.values || {}
      item.values.chatId = value.trim()
    })
  }

  valuesChanged(): void {
    const source = this.selectedSource
    if (this.mode === 'canvas' && source?.kind === 'scene') {
      const values = pickParamValues(this.values) as Record<string, string>
      this.patchSourceDefinition(source, (item) => {
        item.values = { ...values }
      })
    }
  }

  takoChanged(): void {
    const source = this.selectedSource
    if (this.mode === 'canvas' && source?.kind === 'tako') {
      const values = { ...(this.tako as unknown as Record<string, string>) }
      this.patchSourceDefinition(source, (item) => {
        item.values = { ...values }
      })
    }
  }

  setCanvasBackdrop(value: string): void {
    this.canvasBackdrop = value
    this.save()
  }

  setOrientation(orientation: CanvasOrientation): void {
    if (this.orientation === orientation) return
    const from = this.model
    const to = canvasModel(orientation)
    for (const scene of this.scenes) {
      for (const source of scene.sources) {
        const crop = cropOf(source)
        const box = scaleForOrientation(source, from, to)
        const scaleX = source.w > 0 ? box.w / source.w : 1
        const scaleY = source.h > 0 ? box.h / source.h : 1
        source.x = box.x
        source.y = box.y
        source.w = box.w
        source.h = box.h
        source.cropLeft = Math.min(to.width, Math.round(crop.left * scaleX))
        source.cropRight = Math.min(to.width, Math.round(crop.right * scaleX))
        source.cropTop = Math.min(to.height, Math.round(crop.top * scaleY))
        source.cropBottom = Math.min(to.height, Math.round(crop.bottom * scaleY))
      }
    }
    this.orientation = orientation
    this.save()
  }

  pickerOptions(kind: SourceKind): PickerOption[] {
    const options = canvasPickerOptions(kind)
    const preferred = this.selectedSource?.theme ?? this.themeId
    return options
      .map((option, index) => ({ option, index }))
      .sort((a, b) => {
        const pa = a.option.theme === preferred ? 1 : 0
        const pb = b.option.theme === preferred ? 1 : 0
        return pb - pa || a.index - b.index
      })
      .map((entry) => entry.option)
  }

  // ---------------------------------------------------------------- export
  clearExportStatus(): void {
    this.exportStatus = { text: '', warn: false }
  }

  async exportObs(): Promise<void> {
    if (this.exporting) return
    if (!this.sourceTotal) {
      this.exportStatus = {
        text: 'Scene collection kosong — tambahkan source dulu sebelum export.',
        warn: true
      }
      return
    }

    this.exporting = true
    this.exportStatus = { text: 'Menyiapkan scene collection…', warn: false }
    const model = this.model
    const warnings: string[] = []
    let takoPlaceholders = 0

    const jobs: Array<{
      sceneIndex: number
      source: CanvasSource
      promise: Promise<{ url: string; css: string }>
    }> = []

    this.scenes.forEach((scene, sceneIndex) => {
      orderedByLayer(scene.sources)
        .slice()
        .reverse()
        .forEach((source) => {
          if (source.kind === 'chat' && !String(source.values?.chatId ?? this.chatId).trim()) {
            warnings.push('chatId untuk "' + source.label + '" kosong; ganti VIDEO_ID di OBS.')
          }
          if (source.kind === 'tako') takoPlaceholders++

          let promise: Promise<{ url: string; css: string }>
          if (source.kind === 'scene') {
            const url = resolveUrl(
              sceneUrl(source.theme, source.file, source.values),
              exportBaseUrl(window.location.href)
            )
            promise = Promise.resolve({ url, css: '' })
          } else if (source.kind === 'chat') {
            promise = getChatCss(source.theme + '/' + source.file)
              .then((css) => ({
                url: youtubeChatUrl(source, this.chatId),
                css
              }))
              .catch((error: unknown) => {
                warnings.push(
                  'CSS "' + source.label + '" gagal dimuat (' +
                    (error instanceof Error ? error.message : String(error)) +
                    '); source diekspor tanpa CSS.'
                )
                return { url: youtubeChatUrl(source, this.chatId), css: '' }
              })
          } else {
            promise = Promise.resolve({
              url: takoPlaceholderUrl(source.file),
              css: ''
            })
          }
          jobs.push({ sceneIndex, source, promise })
        })
    })

    try {
      const results = await Promise.all(jobs.map((job) => job.promise))
      const exportScenes: ExportScene[] = this.scenes.map((scene) => ({
        name: scene.name,
        sources: []
      }))

      jobs.forEach((job, index) => {
        const payload = results[index]
        const source = job.source
        const exported: ExportSource = {
          label: source.label,
          sourceKey: sourceKey(source),
          url: payload.url,
          css: payload.css || '',
          rerouteAudio: source.controlAudio ?? false,
          shutdown: source.shutdown ?? false,
          refreshWhenActive: source.refreshWhenActive ?? false,
          x: source.x,
          y: source.y,
          w: source.w,
          h: source.h,
          visible: source.visible,
          locked: source.locked,
          z: source.z,
          cropLeft: source.cropLeft ?? 0,
          cropTop: source.cropTop ?? 0,
          cropRight: source.cropRight ?? 0,
          cropBottom: source.cropBottom ?? 0
        }
        exportScenes[job.sceneIndex].sources.push(exported)
      })

      const themed = this.scenes
        .flatMap((scene) => scene.sources)
        .find((source) => source.theme)
      const themeId = themed ? themed.theme : 'Canvas'
      const collectionName = exportCollectionName(themeId, this.orientation)
      const filename = exportFileName(themeId, this.orientation)
      const active = this.activeCanvasScene
      const collection = buildSceneCollection({
        scenes: exportScenes,
        model,
        collectionName,
        currentScene: active ? active.name : undefined
      })

      this.downloadJson(filename, collection)

      let note =
        'Export ' + filename + ' — ' + this.scenes.length + ' scene · ' + this.sourceTotal +
        ' item · ' + this.uniqueSourceTotal + ' source (' + model.width + '×' + model.height +
        '). Import di OBS: Scene Collection → Import.'
      if (this.orientation === 'portrait') {
        note += ' Set Base Canvas Resolution OBS ke 1080×1920 agar posisi source pas.'
      }
      if (takoPlaceholders) {
        note += ' Tako: ganti ISI_OVERLAY_KEY dengan overlay key dari dashboard Tako.'
      }
      if (warnings.length) note += ' Catatan: ' + warnings.join(' ')
      this.exportStatus = { text: note, warn: warnings.length > 0 }
    } catch (error) {
      this.exportStatus = {
        text: 'Export gagal: ' + (error instanceof Error ? error.message : String(error)),
        warn: true
      }
    } finally {
      this.exporting = false
    }
  }

  private downloadJson(filename: string, data: unknown): void {
    const blob = new Blob([JSON.stringify(data, null, 4)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.rel = 'noopener'
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
  }

  // ---------------------------------------------------------------- helper UI
  get sourceRows(): Array<CanvasSource & { short: string; sharedCount: number }> {
    const counts = new Map<string, number>()
    for (const scene of this.scenes) {
      for (const source of scene.sources) {
        const key = sourceKey(source)
        counts.set(key, (counts.get(key) ?? 0) + 1)
      }
    }
    return orderedByLayer(this.sources).map((source) => ({
      ...source,
      short: kindShort(source.kind),
      sharedCount: counts.get(sourceKey(source)) ?? 1
    }))
  }

  async waitForPaint(el: HTMLElement | null): Promise<void> {
    if (!el) return
    await paintCanvasElement(el)
  }
}

export const builder = new BuilderState()
