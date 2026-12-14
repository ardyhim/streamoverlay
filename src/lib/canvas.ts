/**
 * Matematika kanvas bergaya OBS: kotak sumber, clamp, snap, urutan layer,
 * dan konversi saat orientasi kanvas diganti. Semua fungsi murni.
 */

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export interface CanvasModel {
  width: number
  height: number
}

export interface CanvasScene {
  id: string
  name: string
  sources: CanvasSource[]
}

export interface CanvasProject {
  orientation: CanvasOrientation
  backdrop: string
  activeSceneId: string | null
  scenes: CanvasScene[]
}

export type CanvasOrientation = 'landscape' | 'portrait'
export type SourceKind = 'scene' | 'chat' | 'tako'

export interface SourceOptions {
  /** Control audio via OBS (setting `reroute_audio`). */
  controlAudio: boolean
  /** Shutdown source when not visible (setting `shutdown`). */
  shutdown: boolean
  /** Refresh browser when scene becomes active (setting `restart_when_active`). */
  refreshWhenActive: boolean
}

export const SOURCE_OPTION_KEYS = ['controlAudio', 'shutdown', 'refreshWhenActive'] as const
export type SourceOptionKey = (typeof SOURCE_OPTION_KEYS)[number]

/**
 * Default opsi browser source per jenis, mengikuti perilaku export sebelumnya:
 * overlay scene dimatikan saat tidak terlihat, sedangkan audio Tako dikendalikan OBS.
 */
export function defaultSourceOptions(kind: SourceKind): SourceOptions {
  return {
    controlAudio: kind === 'tako',
    shutdown: kind === 'scene',
    refreshWhenActive: false
  }
}

export const CANVAS_PRESETS: Record<CanvasOrientation, CanvasModel> = {
  landscape: { width: 1920, height: 1080 },
  portrait: { width: 1080, height: 1920 }
}

/** Sumber tidak boleh lebih kecil dari ini supaya handle masih bisa dipakai. */
export const MIN_SOURCE_SIZE = 80

export interface CanvasSource extends Box {
  /** ID scene item; unik per kemunculan di scene. */
  id: string
  /**
   * ID sumber OBS yang bisa dipakai bersama lintas scene. Semua scene item
   * dengan `sourceId` sama berbagi URL, tema, nilai, dan opsi browser source;
   * posisi, ukuran, crop, visibilitas, dan layer tetap milik scene item.
   */
  sourceId?: string
  kind: SourceKind
  label: string
  theme: string
  file: string
  values: Record<string, string>
  z: number
  visible: boolean
  locked: boolean
  /** Crop source dalam piksel konten, seperti Alt-drag di OBS. */
  cropLeft?: number
  cropTop?: number
  cropRight?: number
  cropBottom?: number
  /** Opsi browser source OBS; lihat `defaultSourceOptions`. */
  controlAudio?: boolean
  shutdown?: boolean
  refreshWhenActive?: boolean
}

export const CROP_KEYS = ['cropLeft', 'cropTop', 'cropRight', 'cropBottom'] as const
export type CropKey = (typeof CROP_KEYS)[number]
export type CroppedBox = Box & Required<Pick<CanvasSource, CropKey>>

export function canvasModel(orientation: CanvasOrientation): CanvasModel {
  return CANVAS_PRESETS[orientation] ?? CANVAS_PRESETS.landscape
}

export function roundBox(box: Box): Box {
  return {
    x: Math.round(box.x),
    y: Math.round(box.y),
    w: Math.round(box.w),
    h: Math.round(box.h)
  }
}

export function clampBox(box: Box, model: CanvasModel, min = MIN_SOURCE_SIZE): Box {
  const w = Math.max(min, Math.min(model.width, box.w))
  const h = Math.max(min, Math.min(model.height, box.h))
  return roundBox({
    w,
    h,
    x: Math.max(0, Math.min(model.width - w, box.x)),
    y: Math.max(0, Math.min(model.height - h, box.y))
  })
}

export interface SourceCrop {
  left: number
  top: number
  right: number
  bottom: number
}

export type CroppableBox = Box & Partial<Record<CropKey, number>>

function cropPixels(value: unknown): number {
  const number = Number(value)
  return Number.isFinite(number) ? Math.max(0, Math.round(number)) : 0
}

/** Crop sumber dengan nilai aman (tidak negatif, bilangan bulat). */
export function cropOf(source: Partial<Record<CropKey, number>>): SourceCrop {
  return {
    left: cropPixels(source.cropLeft),
    top: cropPixels(source.cropTop),
    right: cropPixels(source.cropRight),
    bottom: cropPixels(source.cropBottom)
  }
}

/** Ukuran konten asli sebelum crop; dipakai untuk iframe dan export OBS. */
export function sourceContentSize(source: CroppableBox): { width: number; height: number } {
  const crop = cropOf(source)
  return {
    width: Math.max(1, Math.round(source.w + crop.left + crop.right)),
    height: Math.max(1, Math.round(source.h + crop.top + crop.bottom))
  }
}

/**
 * Ubah crop dan kotak tampil secara bersamaan. Menambah crop di satu sisi
 * memindahkan tepi itu ke dalam tanpa mengubah ukuran konten; mengurangi crop
 * mengembalikan area yang tersembunyi. Batas kanvas dan ukuran minimum source
 * tetap dijaga.
 */
export function cropByDelta(
  source: CroppableBox,
  delta: Partial<SourceCrop>,
  model: CanvasModel,
  min = MIN_SOURCE_SIZE
): CroppedBox {
  const start = cropOf(source)
  let x = Math.round(source.x)
  let y = Math.round(source.y)
  let w = Math.round(source.w)
  let h = Math.round(source.h)
  let left = start.left
  let top = start.top
  let right = start.right
  let bottom = start.bottom

  let dLeft = Math.round(delta.left ?? 0)
  if (dLeft > 0) dLeft = Math.min(dLeft, w - min)
  else dLeft = Math.max(dLeft, -left, -x)
  left += dLeft
  x += dLeft
  w -= dLeft

  let dRight = Math.round(delta.right ?? 0)
  if (dRight > 0) dRight = Math.min(dRight, w - min)
  else dRight = Math.max(dRight, -right, -(model.width - (x + w)))
  right += dRight
  w -= dRight

  let dTop = Math.round(delta.top ?? 0)
  if (dTop > 0) dTop = Math.min(dTop, h - min)
  else dTop = Math.max(dTop, -top, -y)
  top += dTop
  y += dTop
  h -= dTop

  let dBottom = Math.round(delta.bottom ?? 0)
  if (dBottom > 0) dBottom = Math.min(dBottom, h - min)
  else dBottom = Math.max(dBottom, -bottom, -(model.height - (y + h)))
  bottom += dBottom
  h -= dBottom

  return { x, y, w, h, cropLeft: left, cropTop: top, cropRight: right, cropBottom: bottom }
}

/** Terjemahkan drag handle (n/s/e/w) menjadi perubahan crop seperti Alt-drag OBS. */
export function cropByHandle(
  source: CroppableBox,
  handle: string,
  dx: number,
  dy: number,
  model: CanvasModel,
  min = MIN_SOURCE_SIZE
): CroppedBox {
  const delta: Partial<SourceCrop> = {}
  if (handle.includes('w')) delta.left = dx
  if (handle.includes('e')) delta.right = -dx
  if (handle.includes('n')) delta.top = dy
  if (handle.includes('s')) delta.bottom = -dy
  return cropByDelta(source, delta, model, min)
}

/** Kotak awal saat sumber baru ditambahkan, per jenis. */
export function boxFor(kind: SourceKind, model: CanvasModel): Box {  if (kind === 'chat') {
    const w = Math.min(420, Math.round(model.width * 0.4))
    const h = Math.min(900, model.height - 120)
    return { x: model.width - w - 40, y: 60, w, h }
  }
  if (kind === 'tako') {
    const size = Math.max(240, Math.min(800, model.width - 80, model.height - 80))
    return {
      x: Math.round((model.width - size) / 2),
      y: Math.round((model.height - size) / 2),
      w: size,
      h: size
    }
  }
  return { x: 0, y: 0, w: model.width, h: model.height }
}

/** Tempelkan sumber ke tepi/tengah kanvas saat posisinya dalam ambang tertentu. */
export function snapMove(box: Box, model: CanvasModel, threshold = 10): Box {
  let { x, y } = box
  const xs = [0, Math.round((model.width - box.w) / 2), model.width - box.w]
  const ys = [0, Math.round((model.height - box.h) / 2), model.height - box.h]
  for (const value of xs) {
    if (Math.abs(x - value) <= threshold) x = value
  }
  for (const value of ys) {
    if (Math.abs(y - value) <= threshold) y = value
  }
  return clampBox({ ...box, x, y }, model)
}

/** Skala sumber saat base canvas berubah, menjaga pusat sumber tetap di tempatnya. */
export function scaleForOrientation(box: Box, from: CanvasModel, to: CanvasModel): Box {
  const factor = to.width / from.width
  const centerX = box.x + box.w / 2
  const centerY = box.y + box.h / 2
  let w = Math.max(1, Math.round(box.w * factor))
  let h = Math.max(1, Math.round(box.h * factor))
  const fit = Math.min(1, to.width / w, to.height / h)
  if (fit < 1) {
    w = Math.round(w * fit)
    h = Math.round(h * fit)
  }
  return clampBox({ x: Math.round(centerX * factor - w / 2), y: Math.round(centerY * factor - h / 2), w, h }, to)
}

export function nextZ(sources: readonly CanvasSource[]): number {
  return sources.reduce((max, source) => (source.z > max ? source.z : max), 0) + 1
}

/** Daftar untuk panel layer: paling atas dulu. */
export function orderedByLayer(sources: readonly CanvasSource[]): CanvasSource[] {
  return [...sources].sort((a, b) => b.z - a.z)
}

export function sourceById(sources: readonly CanvasSource[], id: string | null): CanvasSource | null {
  if (!id) return null
  return sources.find((source) => source.id === id) ?? null
}

/** Identitas sumber bersama; source lama tanpa `sourceId` dianggap mandiri. */
export function sourceKey(source: Pick<CanvasSource, 'id' | 'sourceId'>): string {
  return source.sourceId || source.id
}

/** Tukar z dengan tetangga layer; `direction` 1 = naik, -1 = turun. */
export function moveLayer(sources: readonly CanvasSource[], id: string, direction: number): CanvasSource[] {
  const sorted = [...sources].sort((a, b) => a.z - b.z)
  const index = sorted.findIndex((source) => source.id === id)
  const swap = sorted[index + direction]
  if (index === -1 || !swap) return [...sources]
  return sources.map((source) => {
    if (source.id === sorted[index].id) return { ...source, z: swap.z }
    if (source.id === swap.id) return { ...source, z: sorted[index].z }
    return source
  })
}

export function newSourceId(random: () => number = Math.random, now = Date.now()): string {
  return 'cv' + now.toString(36) + random().toString(36).slice(2, 6)
}

/** Nama scene unik seperti OBS; scene dengan nama sama diberi sufiks angka. */
export function uniqueSceneName(scenes: readonly CanvasScene[], base = 'Scene'): string {
  const used = new Set(scenes.map((scene) => scene.name.toLowerCase()))
  const name = String(base ?? '').trim() || 'Scene'
  if (!used.has(name.toLowerCase())) return name
  let copy = 2
  while (used.has((name + ' ' + copy).toLowerCase())) copy++
  return name + ' ' + copy
}

export function createScene(
  name: string,
  id: string,
  sources: readonly CanvasSource[] = []
): CanvasScene {
  return { id, name, sources: [...sources] }
}

export function sceneById(scenes: readonly CanvasScene[], id: string | null): CanvasScene | null {
  if (!id) return null
  return scenes.find((scene) => scene.id === id) ?? null
}

/** Scene aktif; jatuh ke scene pertama bila id tidak dikenal. */
export function activeScene(scenes: readonly CanvasScene[], id: string | null): CanvasScene | null {
  return sceneById(scenes, id) ?? scenes[0] ?? null
}

/** Pindahkan scene di daftar; `direction` 1 = turun, -1 = naik. */
export function moveScene(scenes: readonly CanvasScene[], id: string, direction: number): CanvasScene[] {
  const index = scenes.findIndex((scene) => scene.id === id)
  const target = index + direction
  if (index === -1 || target < 0 || target >= scenes.length) return [...scenes]
  const next = [...scenes]
  const swap = next[target]
  next[target] = next[index]
  next[index] = swap
  return next
}

export interface DuplicateSceneIds {
  sceneId: string
  sourceId: (source: CanvasSource) => string
}

/** Duplikat scene beserta seluruh source-nya (id source baru, nama diberi sufiks). */
export function duplicateScene(
  scenes: readonly CanvasScene[],
  id: string,
  ids: DuplicateSceneIds
): CanvasScene[] {
  const index = scenes.findIndex((scene) => scene.id === id)
  if (index === -1) return [...scenes]
  const original = scenes[index]
  const copy: CanvasScene = {
    id: ids.sceneId,
    name: uniqueSceneName(scenes, original.name + ' copy'),
    sources: original.sources.map((source) => ({
      ...source,
      id: ids.sourceId(source),
      values: { ...source.values }
    }))
  }
  const next = [...scenes]
  next.splice(index + 1, 0, copy)
  return next
}
