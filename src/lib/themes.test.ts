import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  GITHUB_BLOB,
  PARAM_SUPPORT,
  THEMES,
  THEME_OPTIONS,
  canvasPickerOptions,
  canvasSourceLabel,
  defaultSceneFile,
  findTheme,
  firstChatTheme,
  firstTakoTheme,
  isTakoOverlayFile,
  itemsOf,
  overlayThemeOptions,
  takoOverlayLabel,
  themeChatStyles,
  themeHasChat,
  themeHasTako,
  themeIsDark,
  themeList,
  themeTakoOverlays
} from './themes.ts'
import { PARAMS } from './params.ts'

const PUBLIC_DIR = fileURLToPath(new URL('../../public/', import.meta.url))
const gitignore = fs.readFileSync(new URL('../../.gitignore', import.meta.url), 'utf8')
const ignoredPublicDirs = new Set(
  [...gitignore.matchAll(/^\s*public\/([^/\s#]+)\/?\s*$/gm)].map((match) => match[1] ?? '')
)
const publicDirs = fs
  .readdirSync(PUBLIC_DIR, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !ignoredPublicDirs.has(entry.name))
  .map((entry) => entry.name)
  .sort()
const themeIds = THEMES.map((theme) => theme.id).sort()

const exists = (relative: string) => fs.existsSync(path.join(PUBLIC_DIR, relative))

describe('registry tema', () => {
  it('mencakup setiap folder overlay di public/', () => {
    expect(themeIds).toEqual(publicDirs)
  })

  it('tidak punya id duplikat', () => {
    const ids = THEMES.map((theme) => theme.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('setiap scene dan extra benar-benar ada di disk', () => {
    for (const theme of THEMES) {
      expect(theme.scenes.length, theme.id + ' tanpa scene').toBeGreaterThan(0)
      for (const scene of theme.scenes) {
        expect(exists(theme.id + '/' + scene.file), theme.id + '/' + scene.file).toBe(true)
      }
      for (const extra of theme.extras ?? []) {
        expect(exists(theme.id + '/' + extra.file), theme.id + '/' + extra.file).toBe(true)
      }
    }
  })

  it('punya paramSupport untuk setiap scene, hanya berisi parameter baku', () => {
    for (const theme of THEMES) {
      for (const scene of theme.scenes) {
        const keys = PARAM_SUPPORT[theme.id + '/' + scene.file]
        expect(keys, theme.id + '/' + scene.file).toBeDefined()
        for (const key of keys ?? []) {
          expect(PARAMS as readonly string[]).toContain(key)
        }
      }
    }
  })

  it('punya themeOptions per overlay, hanya berisi nilai aman', () => {
    for (const theme of THEMES) {
      for (const scene of theme.scenes) {
        const options = THEME_OPTIONS[theme.id + '/' + scene.file]
        expect(options, theme.id + '/' + scene.file).toBeDefined()
        for (const value of options ?? []) {
          expect(value).toMatch(/^[a-z0-9][a-z0-9_-]*$/)
        }
      }
      for (const extra of theme.extras ?? []) {
        if (extra.kind !== 'source' || !/\.html?$/i.test(extra.file)) continue
        expect(THEME_OPTIONS[theme.id + '/' + extra.file], theme.id + '/' + extra.file).toBeDefined()
      }
    }
  })

  it('setiap tema punya label dan deskripsi scene yang terisi', () => {
    for (const theme of THEMES) {
      for (const scene of theme.scenes) {
        expect(scene.label.trim(), theme.id + '/' + scene.file).not.toBe('')
        expect(scene.desc?.trim(), theme.id + '/' + scene.file).not.toBe('')
      }
    }
  })
})

describe('themeChatStyles', () => {
  it('menemukan stylesheet live chat yang bisa dipratinjau', () => {
    const files = themeChatStyles(findTheme('Droplets')).map((extra) => extra.file)
    expect(files).toEqual(['livechat.css'])
  })

  it('mengabaikan stylesheet panel yang ditandai preview:false', () => {
    const theme = findTheme('jadenbahtera')
    expect(theme.extras?.some((extra) => extra.file === 'livechat.css')).toBe(true)
    expect(themeChatStyles(theme)).toEqual([])
    expect(themeHasChat(theme)).toBe(false)
  })

  it('mendukung lebih dari satu varian tone', () => {
    const files = themeChatStyles(findTheme('Xray')).map((extra) => extra.file)
    expect(files).toEqual(['livechat_light.css', 'livechat_dark.css'])
  })

  it('firstChatTheme selalu mengembalikan tema yang punya chat', () => {
    expect(themeHasChat(firstChatTheme())).toBe(true)
  })
})

describe('Tako', () => {
  it('mendeteksi overlay Tako per tema', () => {
    const files = themeTakoOverlays(findTheme('Postmodern')).map((overlay) => overlay.file)
    expect(files).toEqual(['tako/alert.html', 'tako/songshare.html', 'tako/milestone.html'])
    const seluloid = themeTakoOverlays(findTheme('Seluloid')).map((overlay) => overlay.file)
    expect(seluloid).toEqual([
      'tako/alert.html',
      'tako/songshare.html',
      'tako/milestone.html',
      'tako/timer.html',
      'tako/leaderboard.html'
    ])
  })

  it('tema tanpa folder tako tidak dianggap punya overlay Tako', () => {
    expect(themeHasTako(findTheme('StreetArt'))).toBe(false)
    expect(firstTakoTheme()).not.toBeNull()
  })

  it('mengenali semua jenis overlay Tako untuk preview', () => {
    expect(isTakoOverlayFile('tako/alert.html')).toBe(true)
    expect(isTakoOverlayFile('tako/songshare.html')).toBe(true)
    expect(isTakoOverlayFile('tako/milestone.html')).toBe(true)
    expect(isTakoOverlayFile('tako/timer.html')).toBe(true)
    expect(isTakoOverlayFile('tako/leaderboard.html')).toBe(true)
    expect(isTakoOverlayFile('starting.html')).toBe(false)
    expect(takoOverlayLabel('tako/leaderboard.html')).toBe('Leaderboard')
  })

  it('hanya menawarkan file Tako yang dikenal saat memilih sumber kanvas', () => {
    const options = canvasPickerOptions('tako')
    expect(options.length).toBeGreaterThan(0)
    for (const option of options) {
      expect([
        'tako/alert.html',
        'tako/songshare.html',
        'tako/milestone.html',
        'tako/timer.html',
        'tako/leaderboard.html'
      ]).toContain(option.file)
    }
  })

  it('menautkan template Tako ke sumber GitHub, bukan preview', () => {
    const takoItems = itemsOf(findTheme('Droplets')).filter((item) => item.kind === 'source')
    expect(takoItems.length).toBeGreaterThan(0)
    for (const item of takoItems) {
      expect(item.href.startsWith(GITHUB_BLOB)).toBe(true)
    }
  })
})

describe('label dan palet', () => {
  it('themeList memakai palet tema atau fallback light/dark', () => {
    expect(themeList(findTheme('Droplets'))).toEqual(['light', 'dark', 'dusk', 'moss', 'noir', 'dawn'])
    expect(themeList(findTheme('Postmodern'))).toEqual(['light', 'dark'])
  })

  it('themeList per file memakai opsi hasil deteksi overlay', () => {
    const moon = findTheme('Moon')
    expect(themeList(moon, 'starting.html')).toEqual([
      'dark',
      'light',
      'blood',
      'cobalt',
      'emerald',
      'gold'
    ])
    // Kurasi lama hanya mencatat dark; builder tetap menawarkan semua palet overlay.
    expect(themeList(moon)).toEqual(['dark'])

    expect(themeList(findTheme('Lyrical'), 'starting.html')).toEqual([
      'light',
      'dark',
      'crimson',
      'cobalt',
      'paper',
      'chrome',
      'sakura'
    ])
    expect(themeList(findTheme('Wheatpaste'), 'starting.html')).toEqual(['light', 'dark'])
    expect(overlayThemeOptions('Moon', 'tako/alert.html')).toEqual([
      'dark',
      'light',
      'blood',
      'cobalt',
      'emerald',
      'gold'
    ])
  })

  it('themeList jatuh ke fallback kurasi saat overlay tidak mendeteksi tema', () => {
    expect(themeList(findTheme('Bitmap'), 'starting.html')).toEqual(['light', 'dark'])
  })

  it('themeIsDark mengikuti darkThemes bila didefinisikan', () => {
    const droplets = findTheme('Droplets')
    expect(droplets.darkThemes).toEqual(['dark', 'dusk'])
    expect(themeIsDark(droplets, 'dusk')).toBe(true)
    expect(themeIsDark(droplets, 'moss')).toBe(false)
  })

  it('findTheme jatuh ke tema pertama untuk id tidak dikenal', () => {
    expect(findTheme('tidak-ada')).toBe(THEMES[0])
    expect(findTheme(null)).toBe(THEMES[0])
  })

  it('defaultSceneFile mengembalikan scene pertama', () => {
    for (const theme of THEMES) {
      expect(defaultSceneFile(theme)).toBe(theme.scenes[0].file)
    }
  })

  it('canvasSourceLabel memuat nama tema dan label file', () => {
    const theme = findTheme('Droplets')
    expect(canvasSourceLabel('scene', theme, 'ending.html')).toBe('Overlay · Droplets — Ending')
    expect(canvasSourceLabel('chat', theme, 'livechat.css')).toBe('Live chat · Droplets')
  })
})

describe('canvasPickerOptions', () => {
  it('menawarkan semua scene untuk kind scene', () => {
    const total = THEMES.reduce((sum, theme) => sum + theme.scenes.length, 0)
    expect(canvasPickerOptions('scene')).toHaveLength(total)
  })
})
