/**
 * Penyusun *scene collection* OBS dari state kanvas.
 *
 * Modul ini murni: URL dan CSS sumber sudah diresolusi pemanggil, UUID bisa
 * diinjeksi. Itu membuat JSON hasil export bisa diuji dan dibandingkan
 * dengan scene collection OBS asli.
 */

import type { Box, CanvasModel } from './canvas.ts'

export interface ExportSource extends Box {
  label: string
  /**
   * Identitas sumber bersama. Scene item dengan key sama diekspor sebagai satu
   * record browser source dan beberapa scene item, seperti Add Existing di OBS.
   */
  sourceKey?: string
  visible: boolean
  locked: boolean
  url: string
  css?: string
  rerouteAudio?: boolean
  shutdown?: boolean
  /** Refresh browser when scene becomes active (`restart_when_active`). */
  refreshWhenActive?: boolean
  /** Crop source seperti Alt-drag OBS, dalam piksel konten. */
  cropLeft?: number
  cropTop?: number
  cropRight?: number
  cropBottom?: number
  /** Urutan layer kanvas; sumber dengan z kecil digambar lebih dulu. */
  z?: number
}

export interface ExportScene {
  name: string
  sources: ExportSource[]
}

export interface BuildCollectionInput {
  /** Satu scene saja (bentuk lama). Diabaikan bila `scenes` diisi. */
  sources?: ExportSource[]
  /** Beberapa scene seperti scene collection OBS. */
  scenes?: ExportScene[]
  model: CanvasModel
  collectionName: string
  sceneName?: string
  /** Nama scene yang aktif/terpilih di builder. */
  currentScene?: string
  uuid?: () => string
}

const PREV_VER = 537001985
const CANVAS_UUID = '6c69626f-6273-4c00-9d88-c5136d61696e'

export function makeUuid(): string {
  const cryptoApi = globalThis.crypto
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') return cryptoApi.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const value = Math.floor(Math.random() * 16)
    return (char === 'x' ? value : (value & 0x3) | 0x8).toString(16)
  })
}

/** Nama source unik di dalam scene collection (OBS menolak nama duplikat). */
export function uniqueExportName(base: string | null | undefined, used: Set<string>): string {
  const name = String(base ?? '').replace(/[\r\n\t]+/g, ' ').trim() || 'Source'
  let candidate = name
  let copy = 2
  while (used.has(candidate.toLowerCase())) {
    candidate = name + ' ' + copy
    copy++
  }
  used.add(candidate.toLowerCase())
  return candidate
}

function audioDeviceRecord(name: string, id: string, uuid: string, muted: boolean) {
  return {
    prev_ver: PREV_VER,
    name,
    uuid,
    id,
    versioned_id: id,
    settings: { device_id: 'default' },
    mixers: 255,
    sync: 0,
    flags: 0,
    volume: id === 'wasapi_input_capture' ? 1.0 : 0.57,
    balance: 0.5,
    enabled: true,
    muted,
    'push-to-mute': false,
    'push-to-mute-delay': 0,
    'push-to-talk': false,
    'push-to-talk-delay': 0,
    hotkeys: {
      'libobs.mute': [],
      'libobs.unmute': [],
      'libobs.push-to-mute': [],
      'libobs.push-to-talk': []
    },
    deinterlace_mode: 0,
    deinterlace_field_order: 0,
    monitoring_type: 0,
    private_settings: {}
  }
}

function cropPixels(value: unknown): number {
  const number = Number(value)
  return Number.isFinite(number) ? Math.max(0, Math.round(number)) : 0
}

function browserSourceRecord(
  source: ExportSource,
  name: string,
  uuid: string,
  width?: number,
  height?: number
) {
  const cropLeft = cropPixels(source.cropLeft)
  const cropTop = cropPixels(source.cropTop)
  const cropRight = cropPixels(source.cropRight)
  const cropBottom = cropPixels(source.cropBottom)
  const settings: Record<string, unknown> = {
    url: source.url,
    width: Math.max(1, Math.round(width ?? source.w + cropLeft + cropRight)),
    height: Math.max(1, Math.round(height ?? source.h + cropTop + cropBottom)),
    shutdown: source.shutdown === true,
    restart_when_active: source.refreshWhenActive === true,
    css: source.css ?? ''
  }
  if (source.rerouteAudio) settings.reroute_audio = true
  return {
    prev_ver: PREV_VER,
    name,
    uuid,
    id: 'browser_source',
    versioned_id: 'browser_source',
    settings,
    mixers: 255,
    sync: 0,
    flags: 0,
    volume: 1.0,
    balance: 0.5,
    enabled: true,
    muted: false,
    'push-to-mute': false,
    'push-to-mute-delay': 0,
    'push-to-talk': false,
    'push-to-talk-delay': 0,
    hotkeys: {
      'libobs.mute': [],
      'libobs.unmute': [],
      'libobs.push-to-mute': [],
      'libobs.push-to-talk': [],
      'ObsBrowser.Refresh': []
    },
    deinterlace_mode: 0,
    deinterlace_field_order: 0,
    monitoring_type: 0,
    private_settings: {}
  }
}

function sceneItemRecord(
  source: ExportSource,
  name: string,
  sourceUuid: string,
  id: number,
  model: CanvasModel,
  scale: { x: number; y: number } = { x: 1.0, y: 1.0 }
) {
  return {
    name,
    source_uuid: sourceUuid,
    visible: source.visible,
    locked: source.locked,
    rot: 0.0,
    scale_ref: { x: model.width, y: model.height },
    align: 5,
    bounds_type: 0,
    bounds_align: 0,
    bounds_crop: false,
    crop_left: cropPixels(source.cropLeft),
    crop_top: cropPixels(source.cropTop),
    crop_right: cropPixels(source.cropRight),
    crop_bottom: cropPixels(source.cropBottom),
    id,
    group_item_backup: false,
    pos: { x: Math.round(source.x), y: Math.round(source.y) },
    pos_rel: {
      x: (2 * source.x - model.width) / model.height,
      y: (2 * source.y) / model.height - 1.0
    },
    scale,
    scale_rel: { ...scale },
    bounds: { x: 0.0, y: 0.0 },
    bounds_rel: { x: 0.0, y: 0.0 },
    scale_filter: 'disable',
    blend_method: 'default',
    blend_type: 'normal',
    show_transition: { duration: 300 },
    hide_transition: { duration: 300 },
    private_settings: {}
  }
}

function sceneSourceRecord(name: string, items: ReturnType<typeof sceneItemRecord>[], uuid: string) {
  const hotkeys: Record<string, unknown[]> = { 'OBSBasic.SelectScene': [] }
  for (const item of items) {
    hotkeys['libobs.show_scene_item.' + item.id] = []
    hotkeys['libobs.hide_scene_item.' + item.id] = []
  }
  return {
    prev_ver: PREV_VER,
    name,
    uuid,
    id: 'scene',
    versioned_id: 'scene',
    settings: {
      custom_size: false,
      id_counter: items.length,
      items
    },
    mixers: 0,
    sync: 0,
    flags: 0,
    volume: 1.0,
    balance: 0.5,
    enabled: true,
    muted: false,
    'push-to-mute': false,
    'push-to-mute-delay': 0,
    'push-to-talk': false,
    'push-to-talk-delay': 0,
    hotkeys,
    deinterlace_mode: 0,
    deinterlace_field_order: 0,
    monitoring_type: 0,
    canvas_uuid: CANVAS_UUID,
    private_settings: {}
  }
}

type SourceRecord = ReturnType<typeof browserSourceRecord> | ReturnType<typeof sceneSourceRecord>

export function buildSceneCollection(input: BuildCollectionInput) {
  const uuid = input.uuid ?? makeUuid
  const scenes: ExportScene[] = input.scenes && input.scenes.length
    ? input.scenes
    : [{ name: input.sceneName ?? 'Canvas', sources: input.sources ?? [] }]

  // Nama source dan scene unik di seluruh collection, seperti yang diminta OBS.
  const usedSources = new Set<string>()
  const usedScenes = new Set<string>()
  const records: SourceRecord[] = []
  const sceneRecords: ReturnType<typeof sceneSourceRecord>[] = []
  const sceneOrder: Array<{ name: string }> = []
  const sceneNames: Array<{ original: string; actual: string }> = []
  const sharedSources = new Map<
    string,
    {
      record: ReturnType<typeof browserSourceRecord>
      name: string
      width: number
      height: number
    }
  >()

  scenes.forEach((scene, index) => {
    const originalName = scene.name || 'Scene ' + (index + 1)
    const sceneName = uniqueExportName(originalName, usedScenes)
    sceneNames.push({ original: originalName, actual: sceneName })
    sceneOrder.push({ name: sceneName })

    const items: ReturnType<typeof sceneItemRecord>[] = []
    // Urutan layer: z terkecil digambar lebih dulu, jadi diekspor berurutan naik.
    const ordered = [...scene.sources].sort((a, b) => (a.z ?? 0) - (b.z ?? 0))
    ordered.forEach((source) => {
      const cropLeft = cropPixels(source.cropLeft)
      const cropTop = cropPixels(source.cropTop)
      const cropRight = cropPixels(source.cropRight)
      const cropBottom = cropPixels(source.cropBottom)
      const key = source.sourceKey || ''
      let shared = key ? sharedSources.get(key) : undefined

      if (!shared) {
        const name = uniqueExportName(source.label, usedSources)
        const width = Math.max(1, Math.round(source.w + cropLeft + cropRight))
        const height = Math.max(1, Math.round(source.h + cropTop + cropBottom))
        const record = browserSourceRecord(source, name, uuid(), width, height)
        records.push(record)
        shared = { record, name, width, height }
        if (key) sharedSources.set(key, shared)
      }

      // Scene item boleh punya posisi/ukuran/crop berbeda. Ukuran browser
      // source tetap satu (dari kemunculan pertama), jadi item lain diskalakan.
      const visibleWidth = Math.max(1, shared.width - cropLeft - cropRight)
      const visibleHeight = Math.max(1, shared.height - cropTop - cropBottom)
      items.push(
        sceneItemRecord(
          source,
          shared.name,
          shared.record.uuid,
          items.length + 1,
          input.model,
          { x: source.w / visibleWidth, y: source.h / visibleHeight }
        )
      )
    })

    sceneRecords.push(sceneSourceRecord(sceneName, items, uuid()))
  })

  const requested = input.currentScene
  const matched = requested
    ? sceneNames.find((entry) => entry.original === requested)
      ?? sceneNames.find((entry) => entry.original.toLowerCase() === requested.toLowerCase())
    : null
  const currentScene = matched?.actual ?? sceneOrder[0]?.name ?? 'Canvas'

  return {
    name: input.collectionName,
    DesktopAudioDevice1: audioDeviceRecord('Desktop Audio', 'wasapi_output_capture', uuid(), false),
    DesktopAudioDevice2: audioDeviceRecord('Desktop Audio 2', 'wasapi_output_capture', uuid(), true),
    AuxAudioDevice1: audioDeviceRecord('Mic/Aux', 'wasapi_input_capture', uuid(), true),
    groups: [],
    scene_order: sceneOrder,
    current_scene: currentScene,
    current_program_scene: currentScene,
    canvases: [],
    current_transition: 'Cut',
    transition_duration: 300,
    transitions: [],
    quick_transitions: [
      { name: 'Cut', duration: 300, hotkeys: [], id: 1, fade_to_black: false },
      { name: 'Fade', duration: 300, hotkeys: [], id: 2, fade_to_black: false }
    ],
    saved_projectors: [],
    preview_locked: false,
    scaling_enabled: false,
    scaling_level: -10,
    scaling_off_x: 0.0,
    scaling_off_y: 0.0,
    'virtual-camera': {
      type2: 1,
      scene: currentScene
    },
    modules: {
      'scripts-tool': [],
      'output-timer': {
        streamTimerHours: 0,
        streamTimerMinutes: 0,
        streamTimerSeconds: 30,
        recordTimerHours: 0,
        recordTimerMinutes: 0,
        recordTimerSeconds: 30,
        autoStartStreamTimer: false,
        autoStartRecordTimer: false,
        pauseRecordTimer: false
      },
      'auto-scene-switcher': {
        interval: 300,
        non_matching_scene: '',
        switch_if_not_matching: false,
        active: false,
        switches: []
      },
      captions: {
        source: '',
        enabled: false,
        lang_id: 1033,
        provider: 'mssapi'
      }
    },
    resolution: { x: input.model.width, y: input.model.height },
    version: 2,
    sources: records.concat(sceneRecords)
  }
}

export function exportCollectionName(themeId: string | null | undefined, orientation: string): string {
  return 'Streamoverlay · ' + (themeId || 'Canvas') + ' · ' + orientation
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

export function exportFileName(themeId: string | null | undefined, orientation: string, now = new Date()): string {
  const stamp =
    now.getFullYear() +
    pad(now.getMonth() + 1) +
    pad(now.getDate()) +
    '-' +
    pad(now.getHours()) +
    pad(now.getMinutes())
  const slug = ((themeId || 'canvas') + '-' + orientation)
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  return 'streamoverlay-' + slug + '-' + stamp + '.json'
}
