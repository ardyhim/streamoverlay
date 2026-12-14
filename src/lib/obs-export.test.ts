import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildSceneCollection, exportCollectionName, exportFileName, makeUuid, uniqueExportName } from './obs-export.ts'
import type { ExportSource } from './obs-export.ts'

const FIXTURE = JSON.parse(
  fs.readFileSync(new URL('../../public/Droplets/obs.json', import.meta.url), 'utf8')
) as Record<string, unknown> & { sources: Record<string, unknown>[] }

function uuidSeq(): () => string {
  let index = 0
  return () => {
    index += 1
    return '00000000-0000-4000-8000-' + String(index).padStart(12, '0')
  }
}

function exportSource(partial: Partial<ExportSource> & { label: string; url: string }): ExportSource {
  return {
    x: 0,
    y: 0,
    w: 1920,
    h: 1080,
    visible: true,
    locked: false,
    ...partial
  }
}

const model = { width: 1920, height: 1080 }

const sources = [
  exportSource({
    label: 'Overlay · Droplets',
    url: 'https://ardyhim.github.io/streamoverlay/Droplets/starting.html?streamer=jaden',
    x: 0,
    y: 0,
    w: 1920,
    h: 1080,
    shutdown: true,
    rerouteAudio: true,
    refreshWhenActive: true,
    z: 1
  }),
  exportSource({
    label: 'Overlay · Droplets',
    url: 'https://www.youtube.com/live_chat?is_popout=1&v=abc&dark_theme=1',
    css: '.foo{}',
    x: 1460,
    y: 60,
    w: 420,
    h: 900,
    shutdown: false,
    z: 2
  }),
  exportSource({
    label: 'Tako · Droplets',
    url: 'https://tako.id/overlay/alert-mediashare?overlay_key=ISI_OVERLAY_KEY',
    x: 560,
    y: 140,
    w: 800,
    h: 800,
    shutdown: false,
    rerouteAudio: true,
    locked: true,
    z: 3
  })
]

const collection = buildSceneCollection({
  sources,
  model,
  collectionName: 'Streamoverlay · Droplets · landscape',
  uuid: uuidSeq()
})

const fixtureSources = FIXTURE.sources
const fixtureByKind = (kind: string) => fixtureSources.find((source) => source.id === kind) as Record<string, unknown>

describe('bentuk scene collection', () => {
  it('memakai set key level atas yang sama dengan obs.json asli', () => {
    expect(Object.keys(collection).sort()).toEqual(Object.keys(FIXTURE).sort())
  })

  it('memakai set key browser_source dan scene yang sama dengan obs.json', () => {
    const browser = collection.sources.find((source) => source.id === 'browser_source') as unknown as Record<string, unknown>
    const scene = collection.sources.find((source) => source.id === 'scene') as unknown as Record<string, unknown>
    expect(Object.keys(browser).sort()).toEqual(Object.keys(fixtureByKind('browser_source')).sort())
    expect(Object.keys(scene).sort()).toEqual(Object.keys(fixtureByKind('scene')).sort())
  })

  it('memakai set key scene item yang sama dengan obs.json', () => {
    const scene = collection.sources.find((source) => source.id === 'scene') as unknown as {
      settings: { items: Record<string, unknown>[] }
    }
    const fixtureScene = fixtureByKind('scene') as { settings: { items: Record<string, unknown>[] } }
    expect(Object.keys(scene.settings.items[0]).sort()).toEqual(
      Object.keys(fixtureScene.settings.items[0]).sort()
    )
  })

  it('memakai modul dan quick transition yang sama', () => {
    expect(Object.keys(collection.modules).sort()).toEqual(Object.keys(FIXTURE.modules as object).sort())
    const fixtureQuick = (FIXTURE.quick_transitions as Record<string, unknown>[])[0]
    expect(Object.keys(collection.quick_transitions[0]).sort()).toEqual(Object.keys(fixtureQuick).sort())
  })

  it('menyimpan resolusi, scene, dan versi collection', () => {
    expect(collection.name).toBe('Streamoverlay · Droplets · landscape')
    expect(collection.resolution).toEqual({ x: 1920, y: 1080 })
    expect(collection.version).toBe(2)
    expect(collection.current_scene).toBe('Canvas')
    expect(collection.current_program_scene).toBe('Canvas')
    expect(collection.scene_order).toEqual([{ name: 'Canvas' }])
    expect(collection.sources).toHaveLength(sources.length + 1)
  })
})

describe('source records', () => {
  it('mengekspor sumber sesuai urutan layer (z naik)', () => {
    const names = collection.sources
      .filter((source) => source.id === 'browser_source')
      .map((source) => source.name)
    expect(names).toEqual(['Overlay · Droplets', 'Overlay · Droplets 2', 'Tako · Droplets'])
  })

  it('menyimpan url, ukuran, css, dan opsi browser source', () => {
    const browserSources = collection.sources.filter((source) => source.id === 'browser_source') as unknown as Array<{
      name: string
      settings: Record<string, unknown>
    }>
    const overlay = browserSources.find((source) => source.name === 'Overlay · Droplets')
    expect(overlay?.settings).toMatchObject({
      url: 'https://ardyhim.github.io/streamoverlay/Droplets/starting.html?streamer=jaden',
      width: 1920,
      height: 1080,
      shutdown: true,
      restart_when_active: true,
      reroute_audio: true
    })

    const chat = browserSources.find((source) => source.name === 'Overlay · Droplets 2')
    expect(chat?.settings).toMatchObject({
      width: 420,
      height: 900,
      shutdown: false,
      restart_when_active: false,
      css: '.foo{}'
    })

    const tako = browserSources.find((source) => source.name === 'Tako · Droplets')
    expect(tako?.settings).toMatchObject({ reroute_audio: true, shutdown: false })
  })

  it('mematikan opsi browser source bila tidak diisi', () => {
    const defaults = buildSceneCollection({
      sources: [exportSource({ label: 'Default', url: 'x' })],
      model,
      collectionName: 'x',
      uuid: uuidSeq()
    })
    const record = defaults.sources.find((source) => source.id === 'browser_source') as unknown as {
      settings: Record<string, unknown>
    }
    expect(record.settings).toMatchObject({ shutdown: false, restart_when_active: false })
    expect(record.settings.reroute_audio).toBeUndefined()
  })

  it('membulatkan ukuran minimal 1 piksel', () => {
    const tiny = buildSceneCollection({
      sources: [exportSource({ label: 'Kecil', url: 'x', w: 0.2, h: 0.2 })],
      model,
      collectionName: 'x',
      uuid: uuidSeq()
    })
    const record = tiny.sources.find((source) => source.id === 'browser_source') as unknown as {
      settings: { width: number; height: number }
    }
    expect(record.settings).toMatchObject({ width: 1, height: 1 })
  })

  it('menerjemahkan crop ke ukuran konten browser source dan crop scene item', () => {
    const cropped = buildSceneCollection({
      sources: [
        exportSource({
          label: 'Crop',
          url: 'x',
          x: 100,
          y: 80,
          w: 400,
          h: 300,
          cropLeft: 100,
          cropTop: 80,
          cropRight: 100,
          cropBottom: 80
        })
      ],
      model,
      collectionName: 'x',
      uuid: uuidSeq()
    })
    const browser = cropped.sources.find((source) => source.id === 'browser_source') as unknown as {
      settings: { width: number; height: number }
    }
    const scene = cropped.sources.find((source) => source.id === 'scene') as unknown as {
      settings: { items: Array<Record<string, unknown>> }
    }
    expect(browser.settings).toMatchObject({ width: 600, height: 460 })
    expect(scene.settings.items[0]).toMatchObject({
      crop_left: 100,
      crop_top: 80,
      crop_right: 100,
      crop_bottom: 80,
      pos: { x: 100, y: 80 }
    })
  })

  it('menulis posisi dan pos_rel sesuai kanvas', () => {
    const scene = collection.sources.find((source) => source.id === 'scene') as unknown as {
      settings: { items: Array<Record<string, unknown>> }
    }
    const [overlay, chat, tako] = scene.settings.items
    expect(overlay.pos).toEqual({ x: 0, y: 0 })
    expect(overlay.pos_rel).toEqual({ x: -1.7777777777777777, y: -1 })
    expect(chat.pos).toEqual({ x: 1460, y: 60 })
    expect(chat.pos_rel).toEqual({ x: (2 * 1460 - 1920) / 1080, y: (2 * 60) / 1080 - 1 })
    expect(tako.locked).toBe(true)
  })

  it('memberi id item berurutan dan hotkey show/hide', () => {
    const scene = collection.sources.find((source) => source.id === 'scene') as unknown as {
      settings: { id_counter: number; items: Array<{ id: number; name: string }> }
      hotkeys: Record<string, unknown>
    }
    expect(scene.settings.items.map((item) => item.id)).toEqual([1, 2, 3])
    expect(scene.settings.id_counter).toBe(3)
    expect(scene.hotkeys['libobs.show_scene_item.1']).toEqual([])
    expect(scene.hotkeys['libobs.hide_scene_item.3']).toEqual([])
  })

  it('menautkan source_uuid item ke record browser source', () => {
    const browser = collection.sources.filter((source) => source.id === 'browser_source')
    const scene = collection.sources.find((source) => source.id === 'scene') as unknown as {
      settings: { items: Array<{ source_uuid: string; name: string }> }
    }
    for (const item of scene.settings.items) {
      const match = browser.find((source) => source.uuid === item.source_uuid)
      expect(match?.name).toBe(item.name)
    }
  })

  it('mengisi canvas_uuid dan audio device sesuai fixture', () => {
    const scene = collection.sources.find((source) => source.id === 'scene') as unknown as Record<string, unknown>
    expect(scene.canvas_uuid).toBe('6c69626f-6273-4c00-9d88-c5136d61696e')
    expect(collection.DesktopAudioDevice1).toMatchObject({ id: 'wasapi_output_capture', muted: false })
    expect(collection.DesktopAudioDevice2).toMatchObject({ id: 'wasapi_output_capture', muted: true })
    expect(collection.AuxAudioDevice1).toMatchObject({ id: 'wasapi_input_capture', muted: true })
  })
})

describe('multi-scene', () => {
  const scenes = [
    {
      name: 'Opening',
      sources: [
        exportSource({ label: 'Overlay', url: 'https://example.test/opening', z: 1 }),
        exportSource({ label: 'Chat', url: 'https://example.test/chat', x: 1400, y: 60, w: 420, h: 900, z: 2 })
      ]
    },
    {
      name: 'Gameplay',
      sources: [
        exportSource({ label: 'Overlay', url: 'https://example.test/game', z: 1 }),
        exportSource({ label: 'Tako', url: 'https://example.test/tako', x: 560, y: 140, w: 800, h: 800, z: 2 })
      ]
    }
  ]

  const multi = buildSceneCollection({
    scenes,
    model,
    collectionName: 'Streamoverlay · Multi · landscape',
    currentScene: 'Gameplay',
    uuid: uuidSeq()
  })

  it('mengekspor semua scene sesuai urutan daftar', () => {
    expect(multi.scene_order).toEqual([{ name: 'Opening' }, { name: 'Gameplay' }])
    expect(multi.current_scene).toBe('Gameplay')
    expect(multi.current_program_scene).toBe('Gameplay')
    expect(multi.sources.filter((source) => source.id === 'scene')).toHaveLength(2)
  })

  it('memberi nama source unik lintas scene dan item menunjuk record yang benar', () => {
    const sceneRecords = multi.sources.filter((source) => source.id === 'scene') as unknown as Array<{
      name: string
      settings: { items: Array<{ id: number; name: string; source_uuid: string }> }
    }>
    expect(sceneRecords.map((scene) => scene.name)).toEqual(['Opening', 'Gameplay'])
    expect(sceneRecords[0].settings.items.map((item) => [item.id, item.name])).toEqual([
      [1, 'Overlay'],
      [2, 'Chat']
    ])
    expect(sceneRecords[1].settings.items.map((item) => [item.id, item.name])).toEqual([
      [1, 'Overlay 2'],
      [2, 'Tako']
    ])

    const browser = multi.sources.filter((source) => source.id === 'browser_source') as unknown as Array<{
      uuid: string
      name: string
    }>
    for (const scene of sceneRecords) {
      for (const item of scene.settings.items) {
        expect(browser.find((source) => source.uuid === item.source_uuid)?.name).toBe(item.name)
      }
    }
  })

  it('menggabungkan sourceKey sama menjadi satu browser source lintas scene', () => {
    const shared = buildSceneCollection({
      scenes: [
        {
          name: 'Scene 1',
          sources: [
            exportSource({
              label: 'Overlay',
              sourceKey: 'shared-overlay',
              url: 'https://example.test/overlay',
              shutdown: false,
              rerouteAudio: true,
              z: 1
            })
          ]
        },
        {
          name: 'Scene 2',
          sources: [
            exportSource({
              label: 'Overlay',
              sourceKey: 'shared-overlay',
              url: 'https://example.test/overlay',
              x: 100,
              y: 50,
              w: 960,
              h: 540,
              z: 1
            })
          ]
        }
      ],
      model,
      collectionName: 'x',
      uuid: uuidSeq()
    })
    const browser = shared.sources.filter(
      (source) => source.id === 'browser_source'
    ) as unknown as Array<{ name: string; uuid: string; settings: Record<string, unknown> }>
    const sceneRecords = shared.sources.filter(
      (source) => source.id === 'scene'
    ) as unknown as Array<{
      settings: {
        items: Array<{
          name: string
          source_uuid: string
          scale: { x: number; y: number }
          scale_rel: { x: number; y: number }
        }>
      }
    }>
    const items = sceneRecords.flatMap((scene) => scene.settings.items)

    expect(browser).toHaveLength(1)
    expect(browser[0].name).toBe('Overlay')
    expect(browser[0].settings).toMatchObject({
      width: 1920,
      height: 1080,
      reroute_audio: true,
      shutdown: false
    })
    expect(items).toHaveLength(2)
    expect(items.map((item) => item.name)).toEqual(['Overlay', 'Overlay'])
    expect(new Set(items.map((item) => item.source_uuid))).toEqual(
      new Set([browser[0].uuid])
    )
    expect(items[0].scale).toEqual({ x: 1, y: 1 })
    expect(items[1].scale).toEqual({ x: 0.5, y: 0.5 })
    expect(items[1].scale_rel).toEqual({ x: 0.5, y: 0.5 })
  })

  it('membuat nama scene unik dan memetakan scene aktif ke nama hasil normalisasi', () => {
    const duplicate = buildSceneCollection({
      scenes: [
        { name: 'Scene', sources: [] },
        { name: 'Scene', sources: [] }
      ],
      model,
      collectionName: 'x',
      currentScene: 'Scene',
      uuid: uuidSeq()
    })
    expect(duplicate.scene_order).toEqual([{ name: 'Scene' }, { name: 'Scene 2' }])
    expect(duplicate.current_scene).toBe('Scene')
    expect(duplicate.sources.filter((source) => source.id === 'scene')).toHaveLength(2)
  })

  it('mendukung scene tanpa source', () => {
    const empty = buildSceneCollection({
      scenes: [{ name: 'Kosong', sources: [] }],
      model,
      collectionName: 'x',
      uuid: uuidSeq()
    })
    expect(empty.scene_order).toEqual([{ name: 'Kosong' }])
    expect(empty.sources.filter((source) => source.id === 'browser_source')).toHaveLength(0)
    expect(empty.sources).toHaveLength(1)
  })
})

describe('penamaan', () => {
  it('uniqueExportName menambahkan sufiks dan tidak peka huruf besar/kecil', () => {
    const used = new Set<string>()
    expect(uniqueExportName('Overlay', used)).toBe('Overlay')
    expect(uniqueExportName('overlay', used)).toBe('overlay 2')
    expect(uniqueExportName('  ', used)).toBe('Source')
    expect(uniqueExportName('Baris\nbaru', used)).toBe('Baris baru')
  })

  it('nama collection dan file mengikuti pola export', () => {
    expect(exportCollectionName('Droplets', 'portrait')).toBe('Streamoverlay · Droplets · portrait')
    expect(exportCollectionName(null, 'landscape')).toBe('Streamoverlay · Canvas · landscape')
    expect(exportFileName('Droplets', 'landscape', new Date(2026, 11, 10, 9, 5))).toBe(
      'streamoverlay-droplets-landscape-20261210-0905.json'
    )
    expect(exportFileName(null, 'portrait', new Date(2026, 0, 2, 3, 4))).toBe(
      'streamoverlay-canvas-portrait-20260102-0304.json'
    )
  })
})

describe('makeUuid', () => {
  it('menghasilkan UUID v4 yang unik', () => {
    const first = makeUuid()
    const second = makeUuid()
    expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(second).not.toBe(first)
  })
})
