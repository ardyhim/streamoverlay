import { describe, expect, it } from 'vitest'
import { builderNotes } from './builder-notes.ts'

describe('builderNotes', () => {
  it('melaporkan mode chat efektif', () => {
    expect(builderNotes({ chat: 'off' })[0]).toBe('Mode chat efektif: disembunyikan (chat=off).')
    expect(builderNotes({ chat: 'box' })[0]).toBe('Mode chat efektif: OBS box.')
    expect(builderNotes({ chatId: 'abc' })[0]).toBe('Mode chat efektif: iframe YouTube.')
    expect(builderNotes({})[0]).toBe('Mode chat efektif: OBS box.')
  })

  it('memperingatkan chatId berupa URL lengkap', () => {
    const notes = builderNotes({ chatId: 'https://youtube.com/watch?v=abc' })
    expect(notes).toContain('chatId harus video ID saja, bukan URL lengkap.')
  })

  it('memperingatkan chatId yang diabaikan oleh chat=box atau off', () => {
    expect(builderNotes({ chat: 'box', chatId: 'abc' })).toContain('chat=box membuat chatId diabaikan.')
    expect(builderNotes({ chat: 'off', chatId: 'abc' })).toContain(
      'chat=off menyembunyikan panel, chatId tidak dipakai.'
    )
  })

  it('memperingatkan chatCrop di luar mode iframe', () => {
    expect(builderNotes({ chat: 'box', chatCrop: '1' })).toContain(
      'chatCrop hanya bekerja saat iframe YouTube aktif.'
    )
    expect(builderNotes({ chatId: 'abc', chatCrop: '1' })).not.toContain(
      'chatCrop hanya bekerja saat iframe YouTube aktif.'
    )
  })

  it('memperingatkan chatBg transparan di mode iframe', () => {
    expect(builderNotes({ chatId: 'abc', chatBg: 'transparent' })).toContain(
      'chatBg=transparent hanya berlaku di mode OBS box.'
    )
  })

  it('menjelaskan kombinasi mediaAudio dan media', () => {
    expect(builderNotes({ mediaAudio: '1' })).toContain(
      'mediaAudio butuh media video atau embed YouTube.'
    )
    expect(builderNotes({ mediaAudio: '1', media: 'foto.png' })).toContain(
      'mediaAudio diabaikan untuk media gambar.'
    )
    expect(builderNotes({ mediaAudio: '1', media: 'klip.mp4' })).toContain(
      'Audio media bisa diblokir kebijakan autoplay; video akan fallback ke mute.'
    )
  })

  it('menyebut tone chat gelap otomatis', () => {
    expect(builderNotes({ chatId: 'abc', themeIsDark: true })).toContain(
      'Tema gelap otomatis memakai tone chat gelap.'
    )
    expect(builderNotes({ chatId: 'abc', themeIsDark: true, chatBg: 'light' })).not.toContain(
      'Tema gelap otomatis memakai tone chat gelap.'
    )
  })

  it('menjelaskan countdown yang disembunyikan saat minus kosong atau 0', () => {
    expect(builderNotes({})).toContain('minus kosong/0 menyembunyikan countdown.')
    expect(builderNotes({ minus: '0' })).toContain('minus kosong/0 menyembunyikan countdown.')
    expect(builderNotes({ isEndingScene: true })).toContain(
      'minus kosong/0 menyembunyikan pill countdown offline.'
    )
  })

  it('tidak menyebut countdown saat minus diisi', () => {
    const notes = builderNotes({ minus: '2.5' })
    expect(notes.some((note) => note.includes('countdown'))).toBe(false)
  })
})
