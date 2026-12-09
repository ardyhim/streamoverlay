import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { detectParamSupport, extractScriptSource } from './param-support.ts'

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
