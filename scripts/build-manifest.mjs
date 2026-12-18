#!/usr/bin/env node
/**
 * Membangun manifest tema untuk builder.
 *
 * Sumber kebenaran dibagi dua:
 *   - isi `public/` menentukan file apa yang benar-benar ada (tidak bisa basi);
 *   - `scripts/themes.curated.json` menentukan label/deskripsi/urutan tampil.
 *
 * Tema atau file baru otomatis ikut terdaftar, jadi menambah folder overlay
 * tidak lagi perlu mengedit file builder. Drift dilaporkan ke stderr.
 *
 * Output: src/generated/themes.json
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { detectParamSupport, detectThemeOptions } from '../src/lib/param-support.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PUBLIC_DIR = path.join(root, 'public')
const CURATED_FILE = path.join(root, 'scripts', 'themes.curated.json')
const GITIGNORE_FILE = path.join(root, '.gitignore')
const OUT_FILE = path.join(root, 'src', 'generated', 'themes.json')

const KNOWN_TAKO = {
  'alert.html': { label: 'Alert', desc: 'Alert donasi.' },
  'songshare.html': { label: 'Song Share', desc: 'Now playing, progress, dan antrian lagu.' },
  'milestone.html': { label: 'Milestone', desc: 'Progres donasi per langkah.' },
  'timer.html': { label: 'Timer', desc: 'Timer stream dengan hitung mundur dan tambahan waktu.' },
  'leaderboard.html': { label: 'Leaderboard', desc: 'Papan peringkat donatur dengan badge dan nominal.' }
}

const KNOWN_SCENE_LABELS = {
  'starting.html': 'Starting',
  'ending.html': 'Ending',
  'justchatting.html': 'Just Chatting',
  'justchatiing.html': 'Just Chatting',
  'waiting.html': 'Waiting',
  'index.html': 'Just Chatting'
}

const warnings = []
const notes = []

const isFile = (p) => {
  try {
    return fs.statSync(p).isFile()
  } catch {
    return false
  }
}

const listDir = (p) => {
  try {
    return fs.readdirSync(p, { withFileTypes: true })
  } catch {
    return []
  }
}

function ignoredPublicDirs() {
  const ignored = new Set()
  if (!fs.existsSync(GITIGNORE_FILE)) return ignored
  for (const line of fs.readFileSync(GITIGNORE_FILE, 'utf8').split(/\r?\n/)) {
    const match = /^\s*public\/([^/\s#]+)\/?\s*$/.exec(line)
    if (match?.[1]) ignored.add(match[1])
  }
  return ignored
}

function titleCase(name) {
  return name
    .replace(/\.html?$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

function deriveScenes(dir) {
  return listDir(dir)
    .filter((entry) => entry.isFile() && /\.html?$/i.test(entry.name))
    .map((entry) => ({
      file: entry.name,
      label: KNOWN_SCENE_LABELS[entry.name] || titleCase(entry.name),
      desc: ''
    }))
    .sort((a, b) => a.file.localeCompare(b.file))
}

function deriveExtras(dir) {
  const extras = []
  for (const entry of listDir(dir)) {
    if (entry.isFile() && /^livechat[^/]*\.css$/i.test(entry.name)) {
      extras.push({
        kind: 'css',
        label: entry.name === 'livechat.css' ? 'Live Chat' : 'Live Chat ' + titleCase(entry.name.replace(/^livechat[-_]?/i, '')),
        file: entry.name,
        desc: 'Stylesheet YouTube live chat untuk browser source OBS.'
      })
    }
  }
  const takoDir = path.join(dir, 'tako')
  for (const entry of listDir(takoDir)) {
    if (!entry.isFile() || !/\.html?$/i.test(entry.name)) continue
    if (!KNOWN_TAKO[entry.name]) {
      warnings.push(`public/${path.basename(dir)}/tako/${entry.name} bukan overlay Tako yang dikenal builder`)
      continue
    }
    extras.push({
      kind: 'source',
      label: KNOWN_TAKO[entry.name].label,
      file: 'tako/' + entry.name,
      desc: KNOWN_TAKO[entry.name].desc
    })
  }
  return extras
}

/** Tandai scene yang benar-benar dibaca overlay, untuk peringatan parameter baku. */
function collectSupport(themes) {
  const paramSupport = {}
  const themeOptions = {}
  const scan = (key, file, withParams) => {
    if (!isFile(file)) return
    try {
      const html = fs.readFileSync(file, 'utf8')
      if (withParams) paramSupport[key] = detectParamSupport(html)
      themeOptions[key] = detectThemeOptions(html)
    } catch (err) {
      warnings.push(`gagal membaca public/${key}: ${err.message}`)
    }
  }

  for (const theme of themes) {
    for (const scene of theme.scenes) {
      const file = path.join(PUBLIC_DIR, theme.id, scene.file)
      scan(`${theme.id}/${scene.file}`, file, true)
    }
    for (const extra of theme.extras ?? []) {
      if (extra.kind !== 'source' || !/\.html?$/i.test(extra.file)) continue
      const file = path.join(PUBLIC_DIR, theme.id, extra.file)
      scan(`${theme.id}/${extra.file}`, file, false)
    }
  }
  return { paramSupport, themeOptions }
}

function mergeTheme(curated, dir) {
  const id = path.basename(dir)
  const available = new Set(
    listDir(dir)
      .filter((entry) => entry.isFile() && /\.html?$/i.test(entry.name))
      .map((entry) => entry.name)
  )

  if (!curated) {
    notes.push(`public/${id} belum punya entri di themes.curated.json — memakai label hasil derivasi`)
    return {
      id,
      scenes: deriveScenes(dir),
      extras: deriveExtras(dir),
      generated: true
    }
  }

  const theme = {
    id,
    scenes: curated.scenes.map((scene) => ({ ...scene }))
  }
  if (curated.themes) theme.themes = [...curated.themes]
  if (curated.darkThemes) theme.darkThemes = [...curated.darkThemes]
  if (curated.extras) theme.extras = curated.extras.map((extra) => ({ ...extra }))

  for (const scene of theme.scenes) {
    if (!available.has(scene.file)) {
      warnings.push(`public/${id}/${scene.file} tercantum di themes.curated.json tapi tidak ada di disk`)
    }
  }
  for (const file of available) {
    if (!theme.scenes.some((scene) => scene.file === file)) {
      warnings.push(`public/${id}/${file} tidak tercantum di themes.curated.json — scene tidak muncul di galeri`)
    }
  }

  const extras = theme.extras || []
  const extraFiles = new Set(extras.map((extra) => extra.file))
  for (const extra of deriveExtras(dir)) {
    if (!extraFiles.has(extra.file)) {
      notes.push(`public/${id}/${extra.file} terdeteksi otomatis dan ditambahkan sebagai ${extra.kind}`)
      extras.push(extra)
      extraFiles.add(extra.file)
    }
  }
  if (extras.length) theme.extras = extras

  for (const extra of extras) {
    if (!isFile(path.join(PUBLIC_DIR, id, extra.file))) {
      warnings.push(`public/${id}/${extra.file} tercantum di themes.curated.json tapi tidak ada di disk`)
    }
  }

  if (!theme.scenes.length) {
    warnings.push(`public/${id} tidak punya scene HTML`)
  }

  return theme
}

function main() {
  if (!fs.existsSync(PUBLIC_DIR)) {
    console.error(`[manifest] folder public/ tidak ditemukan di ${PUBLIC_DIR}`)
    process.exit(1)
  }

  const curated = fs.existsSync(CURATED_FILE)
    ? JSON.parse(fs.readFileSync(CURATED_FILE, 'utf8'))
    : { themes: [] }
  const curatedById = new Map(curated.themes.map((theme) => [theme.id, theme]))

  const ignoredDirs = ignoredPublicDirs()
  const dirs = listDir(PUBLIC_DIR)
    .filter((entry) => entry.isDirectory() && !ignoredDirs.has(entry.name))
    .map((entry) => path.join(PUBLIC_DIR, entry.name))
    .sort((a, b) => path.basename(a).localeCompare(path.basename(b)))

  const dirNames = new Set(dirs.map((dir) => path.basename(dir)))
  for (const curatedTheme of curated.themes) {
    if (!dirNames.has(curatedTheme.id)) {
      warnings.push(`tema "${curatedTheme.id}" ada di themes.curated.json tapi folder public/${curatedTheme.id}/ tidak ada`)
    }
  }

  // Urutan tampil mengikuti kurasi; tema baru yang belum dikurasi ditaruh di akhir.
  const ordered = [
    ...curated.themes.filter((theme) => dirNames.has(theme.id)).map((theme) => mergeTheme(theme, path.join(PUBLIC_DIR, theme.id))),
    ...dirs
      .filter((dir) => !curatedById.has(path.basename(dir)))
      .map((dir) => mergeTheme(null, dir))
  ]

  const support = collectSupport(ordered)
  const manifest = {
    themes: ordered,
    paramSupport: support.paramSupport,
    themeOptions: support.themeOptions
  }

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true })
  fs.writeFileSync(OUT_FILE, JSON.stringify(manifest, null, 2) + '\n', 'utf8')

  const sceneCount = ordered.reduce((sum, theme) => sum + theme.scenes.length, 0)
  const extraCount = ordered.reduce((sum, theme) => sum + (theme.extras || []).length, 0)
  console.log(`[manifest] ${ordered.length} tema, ${sceneCount} scene, ${extraCount} extra → ${path.relative(root, OUT_FILE)}`)

  for (const note of notes) console.log(`[manifest] info: ${note}`)
  for (const warning of warnings) console.error(`[manifest] WARN: ${warning}`)
}

main()
