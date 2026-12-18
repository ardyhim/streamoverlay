import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { detectParamSupport, detectThemeOptions, extractScriptSource } from './param-support.ts'

function fixture(path: string): string {
  return fs.readFileSync(new URL('../../public/' + path, import.meta.url), 'utf8')
}

describe('extractScriptSource', () => {
  it('menggabungkan semua blok <script> dan mengabaikan markup', () => {
    const html =
      '<p title="streamer">x</p>' +
      '<script>const a = "ig"</script>' +
      '<script type="module">const b = "yt"</script>'
    expect(extractScriptSource(html)).toBe('const a = "ig"\nconst b = "yt"')
  })

  it('mengembalikan string kosong untuk HTML tanpa script', () => {
    expect(extractScriptSource('<h1>Halo</h1>')).toBe('')
  })
})

describe('detectParamSupport', () => {
  it('mendeteksi parameter yang dibaca lewat pembaca yang dikenal', () => {
    const html = `<script>
      const params = new URLSearchParams(location.search);
      const streamer = params.get("streamer");
      const chat = params.get('chat');
    </script>`
    expect(detectParamSupport(html)).toEqual(['streamer', 'chat'])
  })

  it('mendeteksi alias lama', () => {
    const html = `<script>const user = params.get("name"); const v = params.get("v");</script>`
    expect(detectParamSupport(html)).toEqual(['streamer', 'chatId'])
  })

  it('mengabaikan literal yang bukan argumen pembaca parameter', () => {
    const html = `<script>const label = "streamer"; document.title = label;</script>`
    expect(detectParamSupport(html)).toEqual([])
  })

  it('menghitung key dinamis bila dibaca lewat params.get(x.key)', () => {
    const html = `<script>
      const socialDefs = [{ key: "ig" }, { key: "tt" }];
      socialDefs.forEach(function (item) {
        const value = params.get(item.key);
      });
    </script>`
    expect(detectParamSupport(html)).toEqual(['ig', 'tt'])
  })

  it('tidak menghitung key dinamis bila pembacanya bukan pembaca parameter', () => {
    const html = `<script>
      const list = [{ key: "ig" }];
      list.forEach(function (item) { render(item.key); });
    </script>`
    expect(detectParamSupport(html)).toEqual([])
  })

  it('mengembalikan parameter sesuai urutan baku PARAMS', () => {
    const html = `<script>
      params.get("minus");
      params.get("ig");
      params.get("streamer");
    </script>`
    expect(detectParamSupport(html)).toEqual(['streamer', 'ig', 'minus'])
  })

  it('membaca overlay nyata: Bitmap/starting.html', () => {
    const keys = detectParamSupport(fixture('Bitmap/starting.html'))
    expect(keys).toContain('streamer')
    expect(keys).toContain('chatId')
    expect(keys).toContain('minus')
    expect(keys).not.toContain('media')
  })

  it('membaca overlay nyata: Moon/starting.html', () => {
    const keys = detectParamSupport(fixture('Moon/starting.html'))
    expect(keys).toContain('theme')
    expect(keys).toContain('media')
    expect(keys).toContain('mediaAudio')
    expect(keys).toContain('chatCrop')
  })
})

describe('detectThemeOptions', () => {
  it('mengembalikan kosong untuk overlay yang tidak membaca parameter theme', () => {
    expect(detectThemeOptions('<html><style>[data-theme="dark"]{}</style></html>')).toEqual([])
    expect(detectThemeOptions(fixture('Bitmap/starting.html'))).toEqual([])
  })

  it('membaca peta tema di script dengan urutan kanonik dan default di depan', () => {
    const options = detectThemeOptions(fixture('Droplets/starting.html'))
    expect(options).toEqual(['light', 'dark', 'dusk', 'moss', 'noir', 'dawn'])
    expect(options).not.toContain('amber')
    expect(options).not.toContain('golden')
  })

  it('membaca overlay multi-tema: Moon, Lyrical, Memphis, dan Telemetry', () => {
    expect(detectThemeOptions(fixture('Moon/starting.html'))).toEqual([
      'dark',
      'light',
      'blood',
      'cobalt',
      'emerald',
      'gold'
    ])
    expect(detectThemeOptions(fixture('Lyrical/ending.html'))).toEqual([
      'light',
      'dark',
      'crimson',
      'cobalt',
      'paper',
      'chrome',
      'sakura'
    ])
    expect(detectThemeOptions(fixture('Memphis/index.html'))).toEqual(['bacterio', 'terrazzo', 'casablanca'])
    expect(detectThemeOptions(fixture('Memphis/starting.html'))).toEqual([
      'bacterio',
      'terrazzo',
      'casablanca'
    ])
  })

  it('membaca array objek tema seperti Telemetry', () => {
    const html = `<html><script>
      const params = new URLSearchParams(location.search);
      const THEMES = [
        { id: "light", polarity: "light" },
        { id: "dark", polarity: "dark" },
        { id: "volt", polarity: "dark" }
      ];
      const theme = (params.get("theme") || "light").toLowerCase();
    </script></html>`
    expect(detectThemeOptions(html)).toEqual(['light', 'dark', 'volt'])
  })

  it('mendeteksi tema dari selector data-palette CSS dan default root', () => {
    const html = `<html data-palette="noir"><style>
      html[data-palette="paper"] {}
      html[data-palette="noir"] {}
    </style><script>
      const params = new URLSearchParams(location.search);
      const theme = params.get("theme");
    </script></html>`
    expect(detectThemeOptions(html)).toEqual(['noir', 'paper'])
  })

  it('mengabaikan peta alias dan hanya menyimpan tema kanonik', () => {
    const html = `<html><script>
      const params = new URLSearchParams(location.search);
      const THEMES = { light: {}, dusk: {}, moss: {} };
      const THEME_ALIASES = { amber: "dusk", forest: "moss" };
      const theme = (params.get("theme") || "light").toLowerCase();
    </script></html>`
    expect(detectThemeOptions(html)).toEqual(['light', 'dusk', 'moss'])
  })

  it('menyimpulkan tema terang untuk overlay dua tema yang mengecek "dark"', () => {
    expect(detectThemeOptions(fixture('Halftone/starting.html'))).toEqual(['light', 'dark'])
    expect(detectThemeOptions(fixture('MangaPrint/ending.html'))).toEqual(['light', 'dark'])
    expect(detectThemeOptions(fixture('Postmodern/starting.html'))).toEqual(['light', 'dark'])
    expect(detectThemeOptions(fixture('Xray/starting.html'))).toEqual(['light', 'dark'])
    expect(detectThemeOptions(fixture('Wheatpaste/starting.html'))).toEqual(['light', 'dark'])
  })

  it('mendeteksi tema kelas khusus seperti washi tanpa memasukkan varian non-tema', () => {
    expect(detectThemeOptions(fixture('Sumi-eZen/justchatiing.html'))).toEqual([
      'light',
      'dark',
      'washi'
    ])
    expect(detectThemeOptions(fixture('Sumi-eZen/starting.html'))).toEqual([])
  })

  it('membaca overlay Tako yang punya varian tema', () => {
    expect(detectThemeOptions(fixture('Moon/tako/alert.html'))).toEqual([
      'dark',
      'light',
      'blood',
      'cobalt',
      'emerald',
      'gold'
    ])
    expect(detectThemeOptions(fixture('Droplets/tako/alert.html'))).toEqual([
      'light',
      'dark',
      'dusk',
      'moss',
      'noir',
      'dawn'
    ])
    expect(detectThemeOptions(fixture('Wheatpaste/tako/alert.html'))).toEqual(['light', 'dark'])
  })

  it('menambahkan opsi all hanya bila overlay menangani auto-cycle theme=all', () => {
    const withAll = `<html><style>
      :root[data-palette="paper"] {}
      :root[data-palette="gold"] {}
    </style><script>
      const params = new URLSearchParams(location.search);
      const PALETTES = [
        { name: "vermilion", theme: "dark" },
        { name: "paper", theme: "light" },
        { name: "gold", theme: "dark" }
      ];
      const rawTheme = (params.get("theme") || "").trim().toLowerCase();
      if (rawTheme === "light" || rawTheme === "paper" || rawTheme === "cream") {}
      function startCycle() {
        if (rawTheme !== "all") return;
        setInterval(() => {}, 12000);
      }
    </script></html>`
    expect(detectThemeOptions(withAll)).toEqual(['vermilion', 'paper', 'gold', 'all'])

    const withoutAll = withAll.replace('if (rawTheme !== "all") return;', '')
    expect(detectThemeOptions(withoutAll)).toEqual(['vermilion', 'paper', 'gold'])
  })
})
