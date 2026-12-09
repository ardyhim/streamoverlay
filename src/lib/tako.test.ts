import { describe, expect, it } from 'vitest'
import {
  TAKO_DUMMY,
  escapeHtml,
  escapeJs,
  fillTako,
  formatClock,
  takoPlaceholderUrl,
  takoValuesFromRaw,
  withBase
} from './tako.ts'

describe('escapeHtml', () => {
  it('meng-escape karakter markup', () => {
    expect(escapeHtml('<b class="x">&</b>')).toBe('&lt;b class=&quot;x&quot;&gt;&amp;&lt;/b&gt;')
  })
})

describe('escapeJs', () => {
  it('meng-escape backslash, kutip, dan newline', () => {
    expect(escapeJs('a\\b"c\nd')).toBe('a\\\\b\\"c\\nd')
  })

  it('mencegah tag script penutup keluar dari blok', () => {
    expect(escapeJs('</script>')).toBe('<\\/script>')
    expect(escapeJs('</SCRIPT >')).toBe('<\\/script >')
  })

  it('meng-escape pemisah baris Unicode', () => {
    expect(escapeJs('\u2028\u2029')).toBe('\\u2028\\u2029')
  })
})

describe('fillTako', () => {
  it('mengisi placeholder di markup dengan escaping HTML', () => {
    const html = '<p>{{ gifterName }}</p>'
    expect(fillTako(html, { gifterName: '<Jaden>' })).toBe('<p>&lt;Jaden&gt;</p>')
  })

  it('mengisi placeholder di dalam <script> dengan escaping JS', () => {
    const html = '<script>const name = "{{gifterName}}";</script>'
    expect(fillTako(html, { gifterName: 'a"b' })).toBe('<script>const name = "a\\"b";</script>')
  })

  it('mempertahankan JSON mentah untuk queue', () => {
    const html = '<script>const queue = JSON.parse(\'{{queue}}\');</script>'
    const filled = fillTako(html, { queue: '["a"]' })
    expect(filled).toBe('<script>const queue = JSON.parse(\'["a"]\');</script>')
  })

  it('mengganti placeholder yang tidak dikenal dengan string kosong', () => {
    expect(fillTako('<p>{{tidakAda}}!</p>', {})).toBe('<p>!</p>')
  })

  it('menangani beberapa blok script', () => {
    const html = '<div>{{a}}</div><script>const a = "{{a}}";</script><script>const b = "{{b}}";</script>'
    expect(fillTako(html, { a: '<x>', b: 'y' })).toBe(
      '<div>&lt;x&gt;</div><script>const a = "<x>";</script><script>const b = "y";</script>'
    )
  })
})

describe('withBase', () => {
  it('menyisipkan <base> setelah tag head', () => {
    expect(withBase('<html><head><title>x</title></head></html>', 'https://tako.id/overlay/')).toBe(
      '<html><head>\n  <base href="https://tako.id/overlay/" /><title>x</title></head></html>'
    )
  })

  it('tidak menambahkan <base> dua kali', () => {
    const html = '<head><base href="https://contoh/" /></head>'
    expect(withBase(html, 'https://tako.id/')).toBe(html)
  })

  it('memakai tag base di depan bila tidak ada head', () => {
    expect(withBase('<p>x</p>', 'https://tako.id/')).toBe('<base href="https://tako.id/" />\n<p>x</p>')
  })
})

describe('formatClock', () => {
  it('memformat detik menjadi mm:ss', () => {
    expect(formatClock(0)).toBe('00:00')
    expect(formatClock(65)).toBe('01:05')
    expect(formatClock('125.9')).toBe('02:05')
  })

  it('menganggap nilai negatif atau sampah sebagai nol', () => {
    expect(formatClock(-10)).toBe('00:00')
    expect(formatClock('abc')).toBe('00:00')
  })
})

describe('takoValuesFromRaw', () => {
  it('memakai nilai dummy saat form kosong', () => {
    const values = takoValuesFromRaw({})
    expect(values.gifterName).toBe(TAKO_DUMMY.gifterName)
    expect(values.formattedAmount).toBe(TAKO_DUMMY.formattedAmount)
    expect(values.songTitle).toBe(TAKO_DUMMY.songTitle)
    expect(values.duration).toBe(TAKO_DUMMY.songDuration)
    expect(values.progressPercent).toBe(TAKO_DUMMY.songProgress)
  })

  it('mengisi nilai dari form dan mengambil digit amount', () => {
    const values = takoValuesFromRaw({ name: '  Rina  ', amount: 'Rp 1.250.000' })
    expect(values.gifterName).toBe('Rina')
    expect(values.formattedAmount).toBe('Rp 1.250.000')
    expect(values.amount).toBe('1250000')
  })

  it('mengosongkan pesan bila pengguna mengosongkannya', () => {
    expect(takoValuesFromRaw({ message: '   ' }).message).toBe('')
    expect(takoValuesFromRaw({ message: 'Halo' }).message).toBe('Halo')
  })

  it('menghitung elapsed dari durasi dan progres', () => {
    const values = takoValuesFromRaw({ songDuration: '200', songProgress: '25' })
    expect(values.duration).toBe('200')
    expect(values.progressPercent).toBe('25')
    expect(values.elapsed).toBe('50')
    expect(values.formattedElapsed).toBe('00:50')
    expect(values.formattedDuration).toBe('03:20')
  })

  it('membatasi durasi minimal 1 detik dan progres 0–100', () => {
    expect(takoValuesFromRaw({ songDuration: '0' }).duration).toBe('1')
    expect(takoValuesFromRaw({ songProgress: '150' }).progressPercent).toBe('100')
    expect(takoValuesFromRaw({ songProgress: '-20' }).progressPercent).toBe('0')
  })

  it('mengirim queue sebagai JSON string', () => {
    const values = takoValuesFromRaw({})
    expect(JSON.parse(values.queue)).toEqual(TAKO_DUMMY.queue)
  })
})

describe('takoPlaceholderUrl', () => {
  it('menebak jenis overlay dari nama file', () => {
    expect(takoPlaceholderUrl('tako/songshare.html')).toBe(
      'https://tako.id/overlay/songshare?overlay_key=ISI_OVERLAY_KEY'
    )
    expect(takoPlaceholderUrl('tako/alert.html')).toBe(
      'https://tako.id/overlay/alert-mediashare?overlay_key=ISI_OVERLAY_KEY'
    )
  })

  it('jatuh ke URL overlay generik', () => {
    expect(takoPlaceholderUrl('tako/milestone.html')).toBe(
      'https://tako.id/overlay?overlay_key=ISI_OVERLAY_KEY'
    )
  })
})
