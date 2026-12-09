import { describe, expect, it } from 'vitest'
import { exportBaseUrl, resolveUrl, sceneUrl, withCacheBust } from './url.ts'

describe('resolveUrl', () => {
  it('menggabungkan path relatif dengan base GitHub Pages', () => {
    expect(resolveUrl('Bitmap/starting.html', 'https://ardyhim.github.io/streamoverlay/')).toBe(
      'https://ardyhim.github.io/streamoverlay/Bitmap/starting.html'
    )
  })

  it('mengembalikan path apa adanya bila base tidak valid', () => {
    expect(resolveUrl('Bitmap/starting.html', '')).toBe('Bitmap/starting.html')
  })
})

describe('sceneUrl', () => {
  it('menyusun path scene dengan query baku', () => {
    expect(sceneUrl('Droplets', 'starting.html', { streamer: 'Jaden', bg: 'transparent' })).toBe(
      'Droplets/starting.html?streamer=Jaden&bg=transparent'
    )
  })

  it('tanpa query bila semua nilai kosong', () => {
    expect(sceneUrl('Droplets', 'ending.html', null)).toBe('Droplets/ending.html')
    expect(sceneUrl('Droplets', 'ending.html', { ig: '' })).toBe('Droplets/ending.html')
  })

  it('menormalkan nilai sebelum masuk URL', () => {
    expect(sceneUrl('Droplets', 'starting.html', { ig: '@jaden', minus: '2.50' })).toBe(
      'Droplets/starting.html?ig=jaden&minus=2.5'
    )
  })
})

describe('withCacheBust', () => {
  it('menambahkan parameter unik pada URL tanpa query', () => {
    expect(withCacheBust('Droplets/starting.html', 123)).toBe('Droplets/starting.html?_r=123')
  })

  it('memakai & bila URL sudah punya query', () => {
    expect(withCacheBust('Droplets/starting.html?theme=dark', 'abc')).toBe(
      'Droplets/starting.html?theme=dark&_r=abc'
    )
  })
})

describe('exportBaseUrl', () => {
  it('memakai direktori halaman saat dibuka lewat http(s)', () => {
    expect(exportBaseUrl('https://ardyhim.github.io/streamoverlay/index.html')).toBe(
      'https://ardyhim.github.io/streamoverlay/'
    )
    expect(exportBaseUrl('http://localhost:5173/')).toBe('http://localhost:5173/')
  })

  it('jatuh ke GitHub Pages saat dibuka dari file://', () => {
    expect(exportBaseUrl('file:///D:/CODING/streamoverlay/index.html')).toBe(
      'https://ardyhim.github.io/streamoverlay/'
    )
  })

  it('menerima fallback kustom', () => {
    expect(exportBaseUrl('file:///x.html', 'https://contoh.test/base/')).toBe('https://contoh.test/base/')
  })
})
