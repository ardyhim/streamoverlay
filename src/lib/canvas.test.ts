import { describe, expect, it } from 'vitest'
import {
  CANVAS_PRESETS,
  MIN_SOURCE_SIZE,
  boxFor,
  canvasModel,
  clampBox,
  createScene,
  cropByDelta,
  cropByHandle,
  cropOf,
  defaultSourceOptions,
  duplicateScene,
  moveLayer,
  moveScene,
  newSourceId,
  nextZ,
  orderedByLayer,
  roundBox,
  scaleForOrientation,
  sceneById,
  activeScene,
  snapMove,
  sourceById,
  sourceContentSize,
  sourceKey,
  uniqueSceneName,
  type CanvasScene,
  type CanvasSource
} from './canvas.ts'

function source(partial: Partial<CanvasSource> & { id: string; z: number }): CanvasSource {
  return {
    kind: 'scene',
    label: partial.id,
    theme: 'Droplets',
    file: 'starting.html',
    values: {},
    x: 0,
    y: 0,
    w: 100,
    h: 100,
    visible: true,
    locked: false,
    ...partial
  }
}

describe('canvasModel', () => {
  it('memetakan orientasi ke resolusi OBS', () => {
    expect(canvasModel('landscape')).toEqual({ width: 1920, height: 1080 })
    expect(canvasModel('portrait')).toEqual({ width: 1080, height: 1920 })
    expect(CANVAS_PRESETS.portrait.width).toBe(1080)
  })

  it('jatuh ke landscape untuk nilai tak dikenal', () => {
    expect(canvasModel('kotak' as never)).toEqual({ width: 1920, height: 1080 })
  })
})

describe('roundBox', () => {
  it('membulatkan semua sisi', () => {
    expect(roundBox({ x: 1.4, y: 1.6, w: 10.5, h: 10.4 })).toEqual({ x: 1, y: 2, w: 11, h: 10 })
  })
})

describe('clampBox', () => {
  const model = { width: 1920, height: 1080 }

  it('menjaga ukuran minimal agar handle masih bisa dipakai', () => {
    expect(clampBox({ x: 0, y: 0, w: 10, h: 10 }, model)).toEqual({
      x: 0,
      y: 0,
      w: MIN_SOURCE_SIZE,
      h: MIN_SOURCE_SIZE
    })
  })

  it('membatasi ukuran ke kanvas', () => {
    expect(clampBox({ x: 0, y: 0, w: 5000, h: 5000 }, model)).toEqual({
      x: 0,
      y: 0,
      w: 1920,
      h: 1080
    })
  })

  it('mendorong kotak kembali ke dalam kanvas', () => {
    expect(clampBox({ x: -50, y: 2000, w: 400, h: 300 }, model)).toEqual({
      x: 0,
      y: 780,
      w: 400,
      h: 300
    })
    expect(clampBox({ x: 1800, y: 1000, w: 400, h: 300 }, model)).toEqual({
      x: 1520,
      y: 780,
      w: 400,
      h: 300
    })
  })
})

describe('crop', () => {
  const model = { width: 1920, height: 1080 }
  const box = { x: 0, y: 0, w: 400, h: 300 }

  it('menormalkan nilai crop bawaan dan negatif', () => {
    expect(cropOf({})).toEqual({ left: 0, top: 0, right: 0, bottom: 0 })
    expect(cropOf({ cropLeft: -20, cropTop: 12.6, cropRight: 3.2, cropBottom: 0 })).toEqual({
      left: 0,
      top: 13,
      right: 3,
      bottom: 0
    })
  })

  it('ukuran konten tetap sama saat crop ditambah', () => {
    const result = cropByHandle(box, 'w', 100, 0, model)
    expect(result).toMatchObject({ x: 100, y: 0, w: 300, h: 300, cropLeft: 100, cropRight: 0 })
    expect(sourceContentSize(result)).toEqual({ width: 400, height: 300 })
  })

  it('crop kanan dan bawah menggerakkan tepi tanpa menggeser posisi', () => {
    const right = cropByHandle(box, 'e', -100, 0, model)
    expect(right).toMatchObject({ x: 0, y: 0, w: 300, h: 300, cropRight: 100 })
    const bottom = cropByHandle(box, 's', 0, -100, model)
    expect(bottom).toMatchObject({ x: 0, y: 0, w: 400, h: 200, cropBottom: 100 })
  })

  it('crop pojok menggabungkan dua sisi', () => {
    const result = cropByHandle(box, 'nw', 50, 40, model)
    expect(result).toMatchObject({ x: 50, y: 40, w: 350, h: 260, cropLeft: 50, cropTop: 40 })
  })

  it('tidak mengecilkan source di bawah ukuran minimum', () => {
    const result = cropByHandle(box, 'w', 1000, 0, model)
    expect(result.w).toBe(MIN_SOURCE_SIZE)
    expect(result.cropLeft).toBe(400 - MIN_SOURCE_SIZE)
  })

  it('membuka crop kembali dibatasi tepi kanvas', () => {
    const cropped = { ...box, x: 20, y: 20, cropLeft: 50, cropTop: 50 }
    const result = cropByDelta(cropped, { left: -100, top: -100 }, model)
    expect(result).toMatchObject({ x: 0, y: 0, w: 420, h: 320, cropLeft: 30, cropTop: 30 })
  })

  it('cropByDelta dipakai untuk reset semua sisi', () => {
    const cropped = { ...box, x: 100, y: 80, w: 200, h: 140, cropLeft: 100, cropTop: 80, cropRight: 100, cropBottom: 80 }
    const result = cropByDelta(cropped, { left: -100, top: -80, right: -100, bottom: -80 }, model)
    expect(result).toMatchObject({ x: 0, y: 0, w: 400, h: 300, cropLeft: 0, cropTop: 0, cropRight: 0, cropBottom: 0 })
  })
})

describe('defaultSourceOptions', () => {
  it('mengikuti perilaku export lama per jenis source', () => {
    expect(defaultSourceOptions('scene')).toEqual({
      controlAudio: false,
      shutdown: true,
      refreshWhenActive: false
    })
    expect(defaultSourceOptions('chat')).toEqual({
      controlAudio: false,
      shutdown: false,
      refreshWhenActive: false
    })
    expect(defaultSourceOptions('tako')).toEqual({
      controlAudio: true,
      shutdown: false,
      refreshWhenActive: false
    })
  })
})

describe('boxFor', () => {
  it('scene mengisi seluruh kanvas', () => {
    expect(boxFor('scene', { width: 1920, height: 1080 })).toEqual({ x: 0, y: 0, w: 1920, h: 1080 })
  })

  it('chat menempel di kanan atas dengan lebar maksimal 420', () => {
    const box = boxFor('chat', { width: 1920, height: 1080 })
    expect(box).toEqual({ x: 1460, y: 60, w: 420, h: 900 })
  })

  it('tako tampil sebagai kotak tengah berukuran 800', () => {
    expect(boxFor('tako', { width: 1920, height: 1080 })).toEqual({
      x: 560,
      y: 140,
      w: 800,
      h: 800
    })
  })

  it('tako mengecil di kanvas portrait', () => {
    const box = boxFor('tako', { width: 1080, height: 1920 })
    expect(box.w).toBe(box.h)
    expect(box.w).toBe(800)
  })
})

describe('snapMove', () => {
  const model = { width: 1920, height: 1080 }

  it('menempel ke tepi kiri dan atas', () => {
    expect(snapMove({ x: 6, y: 8, w: 400, h: 300 }, model)).toMatchObject({ x: 0, y: 0 })
  })

  it('menempel ke tengah kanvas', () => {
    expect(snapMove({ x: 762, y: 392, w: 400, h: 300 }, model)).toMatchObject({ x: 760, y: 390 })
  })

  it('tidak menggeser di luar ambang', () => {
    expect(snapMove({ x: 100, y: 150, w: 400, h: 300 }, model)).toMatchObject({ x: 100, y: 150 })
  })

  it('tetap menjaga kotak di dalam kanvas', () => {
    expect(snapMove({ x: 5000, y: 5000, w: 400, h: 300 }, model)).toMatchObject({
      x: 1520,
      y: 780
    })
  })
})

describe('scaleForOrientation', () => {
  it('menskalakan sumber dan menjaga pusatnya saat pindah ke portrait', () => {
    const from = { width: 1920, height: 1080 }
    const to = { width: 1080, height: 1920 }
    const scaled = scaleForOrientation({ x: 960, y: 390, w: 400, h: 300 }, from, to)
    // Faktor 1080/1920 = 0.5625
    expect(scaled.w).toBe(225)
    expect(scaled.h).toBe(169)
    expect(scaled.x).toBe(540)
    expect(scaled.y).toBe(219)
  })

  it('mengecilkan sumber yang tidak muat di kanvas baru', () => {
    const from = { width: 1920, height: 1080 }
    const to = { width: 1080, height: 600 }
    const scaled = scaleForOrientation({ x: 0, y: 0, w: 1920, h: 1080 }, from, to)
    expect(scaled.w).toBeLessThanOrEqual(to.width)
    expect(scaled.h).toBeLessThanOrEqual(to.height)
    expect(scaled.x).toBeGreaterThanOrEqual(0)
    expect(scaled.y).toBeGreaterThanOrEqual(0)
  })
})

describe('layer', () => {
  const sources = [
    source({ id: 'a', z: 1 }),
    source({ id: 'b', z: 2 }),
    source({ id: 'c', z: 3 })
  ]

  it('nextZ mengembalikan z tertinggi + 1', () => {
    expect(nextZ(sources)).toBe(4)
    expect(nextZ([])).toBe(1)
  })

  it('orderedByLayer menampilkan yang paling atas dulu', () => {
    expect(orderedByLayer(sources).map((item) => item.id)).toEqual(['c', 'b', 'a'])
    expect(sources.map((item) => item.id)).toEqual(['a', 'b', 'c'])
  })

  it('moveLayer menukar z dengan tetangga', () => {
    const up = moveLayer(sources, 'a', 1)
    expect(up.find((item) => item.id === 'a')?.z).toBe(2)
    expect(up.find((item) => item.id === 'b')?.z).toBe(1)

    const down = moveLayer(sources, 'c', -1)
    expect(down.find((item) => item.id === 'c')?.z).toBe(2)
    expect(down.find((item) => item.id === 'b')?.z).toBe(3)
  })

  it('moveLayer tidak berbuat apa-apa di ujung atau id tak dikenal', () => {
    expect(moveLayer(sources, 'c', 1).map((item) => item.z)).toEqual([1, 2, 3])
    expect(moveLayer(sources, 'a', -1).map((item) => item.z)).toEqual([1, 2, 3])
    expect(moveLayer(sources, 'x', 1).map((item) => item.z)).toEqual([1, 2, 3])
  })

  it('sourceById mencari sumber atau null', () => {
    expect(sourceById(sources, 'b')?.id).toBe('b')
    expect(sourceById(sources, 'x')).toBeNull()
    expect(sourceById(sources, null)).toBeNull()
  })

  it('sourceKey memakai sourceId bersama atau id scene item sebagai fallback', () => {
    expect(sourceKey({ id: 'item', sourceId: 'shared' })).toBe('shared')
    expect(sourceKey({ id: 'item' })).toBe('item')
  })
})

describe('newSourceId', () => {
  it('menggabungkan timestamp dan angka acak', () => {
    expect(newSourceId(() => 0.5, 1700000000000)).toBe('cv' + (1700000000000).toString(36) + 'i')
  })
})

describe('scene collection', () => {
  const scene = (id: string, name: string, sources: CanvasSource[] = []): CanvasScene => ({
    id,
    name,
    sources
  })

  it('uniqueSceneName memberi sufiks angka bila nama sudah dipakai', () => {
    const scenes = [scene('a', 'Game'), scene('b', 'Game 2')]
    expect(uniqueSceneName(scenes, 'Game')).toBe('Game 3')
    expect(uniqueSceneName(scenes, 'Chat')).toBe('Chat')
    expect(uniqueSceneName([], '  ')).toBe('Scene')
  })

  it('sceneById dan activeScene jatuh ke scene pertama', () => {
    const scenes = [scene('a', 'Satu'), scene('b', 'Dua')]
    expect(sceneById(scenes, 'b')?.name).toBe('Dua')
    expect(sceneById(scenes, 'x')).toBeNull()
    expect(activeScene(scenes, 'x')?.id).toBe('a')
    expect(activeScene([], 'a')).toBeNull()
  })

  it('createScene menyalin daftar source', () => {
    const sources = [source({ id: 'a', z: 1 })]
    const created = createScene('Baru', 'sc1', sources)
    expect(created).toMatchObject({ id: 'sc1', name: 'Baru' })
    expect(created.sources).toEqual(sources)
    expect(created.sources).not.toBe(sources)
  })

  it('moveScene menukar posisi tanpa mengubah array asli', () => {
    const scenes = [scene('a', 'Satu'), scene('b', 'Dua'), scene('c', 'Tiga')]
    expect(moveScene(scenes, 'a', 1).map((item) => item.id)).toEqual(['b', 'a', 'c'])
    expect(moveScene(scenes, 'c', -1).map((item) => item.id)).toEqual(['a', 'c', 'b'])
    expect(moveScene(scenes, 'a', -1)).toEqual(scenes)
    expect(moveScene(scenes, 'c', 1)).toEqual(scenes)
    expect(moveScene(scenes, 'x', 1)).toEqual(scenes)
    expect(scenes.map((item) => item.id)).toEqual(['a', 'b', 'c'])
  })

  it('duplicateScene menyalin source dengan id item baru dan sourceId bersama', () => {
    const scenes = [
      scene('a', 'Game', [source({ id: 'src', sourceId: 'shared-src', z: 1 })])
    ]
    let count = 0
    const next = duplicateScene(scenes, 'a', {
      sceneId: 'copy',
      sourceId: () => 'copy-src-' + ++count
    })
    expect(next.map((item) => item.id)).toEqual(['a', 'copy'])
    const copy = next[1]
    expect(copy.name).toBe('Game copy')
    expect(copy.sources[0].id).toBe('copy-src-1')
    expect(copy.sources[0].sourceId).toBe('shared-src')
    expect(copy.sources[0].values).not.toBe(scenes[0].sources[0].values)
    expect(scenes[0].sources[0].id).toBe('src')
  })

  it('duplicateScene mengabaikan id yang tidak dikenal', () => {
    const scenes = [scene('a', 'Game')]
    expect(
      duplicateScene(scenes, 'x', { sceneId: 'copy', sourceId: () => 's' })
    ).toEqual(scenes)
  })
})
