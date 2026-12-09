import { describe, expect, it } from 'vitest'
import {
  buildQuery,
  chatCropLevel,
  isImageMedia,
  isVideoMedia,
  isYouTubeUrl,
  liveChatUrl,
  mediaKind,
  normalizeParamValue,
  pickParamValues,
  resolveChatMode
} from './params.ts'

describe('normalizeParamValue', () => {
  it('trims dan membuang nilai kosong', () => {
    expect(normalizeParamValue('streamer', '  ')).toBe('')
    expect(normalizeParamValue('streamer', null)).toBe('')
    expect(normalizeParamValue('title', '  Late Night  ')).toBe('Late Night')
  })

  it('membuang awalan @ pada handle sosial', () => {
    expect(normalizeParamValue('ig', '@jadenbahtera')).toBe('jadenbahtera')
    expect(normalizeParamValue('tt', '@@@jaden')).toBe('jaden')
    expect(normalizeParamValue('streamer', '@nama')).toBe('nama')
  })

  it('tidak membuang @ di tengah nilai biasa', () => {
    expect(normalizeParamValue('title', 'email@contoh')).toBe('email@contoh')
  })

  it('menormalkan minus sebagai menit desimal', () => {
    expect(normalizeParamValue('minus', '2.50')).toBe('2.5')
    expect(normalizeParamValue('minus', '0')).toBe('0')
    expect(normalizeParamValue('minus', ' 10 ')).toBe('10')
  })

  it('menolak minus negatif atau bukan angka', () => {
    expect(normalizeParamValue('minus', '-3')).toBe('')
    expect(normalizeParamValue('minus', 'lima')).toBe('')
    expect(normalizeParamValue('minus', '')).toBe('')
  })
})

describe('pickParamValues', () => {
  it('hanya menyimpan parameter baku yang terisi, urut PARAMS', () => {
    const values = pickParamValues({
      title: 'Halo',
      streamer: '@jaden',
      img: 'diabaikan-karena-bukan-key-baku',
      media: 'foto.png',
      unknown: 'x'
    })
    expect(values).toEqual({ streamer: 'jaden', title: 'Halo', media: 'foto.png' })
    expect(Object.keys(values)).toEqual(['streamer', 'title', 'media'])
  })

  it('menerima nilai non-string dan mengabaikan null', () => {
    expect(pickParamValues({ minus: 2.5, ig: null })).toEqual({ minus: '2.5' })
  })

  it('aman untuk input kosong', () => {
    expect(pickParamValues(null)).toEqual({})
    expect(pickParamValues(undefined)).toEqual({})
  })
})

describe('buildQuery', () => {
  it('menyusun query string tanpa nilai kosong', () => {
    const query = buildQuery({ streamer: 'Jaden Bahtera', ig: '@jaden', chatId: '' })
    const params = new URLSearchParams(query)
    expect(params.get('streamer')).toBe('Jaden Bahtera')
    expect(params.get('ig')).toBe('jaden')
    expect(params.has('chatId')).toBe(false)
  })

  it('mengembalikan string kosong bila tidak ada nilai', () => {
    expect(buildQuery({})).toBe('')
    expect(buildQuery(null)).toBe('')
  })

  it('meng-encode karakter khusus', () => {
    const query = buildQuery({ title: 'a&b=c' })
    expect(query).toBe('title=a%26b%3Dc')
  })
})

describe('resolveChatMode', () => {
  it('menyembunyikan panel untuk off/none/hide (case-insensitive)', () => {
    expect(resolveChatMode('off', 'abc')).toBe('hidden')
    expect(resolveChatMode('NONE', 'abc')).toBe('hidden')
    expect(resolveChatMode(' hide ', 'abc')).toBe('hidden')
  })

  it('memaksa OBS box saat chat=box walau chatId diisi', () => {
    expect(resolveChatMode('box', 'abc')).toBe('box')
  })

  it('memakai iframe bila chatId tersedia tanpa mode eksplisit', () => {
    expect(resolveChatMode('', 'abc')).toBe('iframe')
    expect(resolveChatMode(undefined, ' abc ')).toBe('iframe')
  })

  it('jatuh ke OBS box bila tidak ada chatId', () => {
    expect(resolveChatMode('', '')).toBe('box')
    expect(resolveChatMode(null, null)).toBe('box')
  })
})

describe('media detection', () => {
  it('mengenali gambar termasuk query/hash', () => {
    expect(isImageMedia('foto.JPG')).toBe(true)
    expect(isImageMedia('https://x.test/a.webp?v=2')).toBe(true)
    expect(isImageMedia('poster.svg#id')).toBe(true)
    expect(isImageMedia('klip.mp4')).toBe(false)
  })

  it('mengenali video termasuk query/hash', () => {
    expect(isVideoMedia('klip.MP4')).toBe(true)
    expect(isVideoMedia('https://x.test/a.webm?x=1')).toBe(true)
    expect(isVideoMedia('foto.png')).toBe(false)
  })

  it('mengenali URL YouTube yang didukung', () => {
    expect(isYouTubeUrl('https://www.youtube.com/watch?v=abc')).toBe(true)
    expect(isYouTubeUrl('https://youtu.be/abc')).toBe(true)
    expect(isYouTubeUrl('https://www.youtube.com/shorts/abc')).toBe(true)
    expect(isYouTubeUrl('https://www.youtube.com/embed/abc')).toBe(true)
    expect(isYouTubeUrl('https://contoh.test/video.mp4')).toBe(false)
  })

  it('memprioritaskan YouTube, lalu video, lalu gambar', () => {
    expect(mediaKind('https://youtu.be/abc')).toBe('youtube')
    expect(mediaKind('klip.webm')).toBe('video')
    expect(mediaKind('gambar.png')).toBe('image')
    expect(mediaKind('https://contoh.test/tanpa-ekstensi')).toBe('image')
  })
})

describe('chatCropLevel', () => {
  it('memparse angka positif dan membatasi maksimal 3', () => {
    expect(chatCropLevel('1')).toBe(1)
    expect(chatCropLevel('2')).toBe(2)
    expect(chatCropLevel('9')).toBe(3)
  })

  it('mengembalikan 0 untuk nilai kosong, nol, atau sampah', () => {
    expect(chatCropLevel('')).toBe(0)
    expect(chatCropLevel(null)).toBe(0)
    expect(chatCropLevel('0')).toBe(0)
    expect(chatCropLevel('-2')).toBe(0)
    expect(chatCropLevel('abc')).toBe(0)
  })
})

describe('liveChatUrl', () => {
  it('meng-encode video ID dan menambahkan dark_theme', () => {
    expect(liveChatUrl('abc 123')).toBe('https://www.youtube.com/live_chat?is_popout=1&v=abc%20123')
    expect(liveChatUrl('abc', { dark: true })).toBe(
      'https://www.youtube.com/live_chat?is_popout=1&v=abc&dark_theme=1'
    )
  })

  it('tetap menghasilkan URL dasar tanpa video ID', () => {
    expect(liveChatUrl('')).toBe('https://www.youtube.com/live_chat?is_popout=1')
  })
})
