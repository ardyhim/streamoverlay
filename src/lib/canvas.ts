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

export type CanvasOrientation = 'landscape' | 'portrait'
export type SourceKind = 'scene' | 'chat' | 'tako'

export const CANVAS_PRESETS: Record<CanvasOrientation, CanvasModel> = {
  landscape: { width: 1920, height: 1080 },
  portrait: { width: 1080, height: 1920 }
}

/** Sumber tidak boleh lebih kecil dari ini supaya handle masih bisa dipakai. */
export const MIN_SOURCE_SIZE = 80

export interface CanvasSource extends Box {
  id: string
  kind: SourceKind
  label: string
  theme: string
  file: string
  values: Record<string, string>
  z: number
  visible: boolean
  locked: boolean
}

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

/** Kotak awal saat sumber baru ditambahkan, per jenis. */
export function boxFor(kind: SourceKind, model: CanvasModel): Box {
  if (kind === 'chat') {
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
