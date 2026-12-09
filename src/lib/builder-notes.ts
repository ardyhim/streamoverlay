/**
 * Catatan kontekstual di bawah preview: mode chat yang benar-benar aktif,
 * kombinasi parameter yang diabaikan, dan perilaku countdown.
 * Murni string logic supaya kombinasi parameter bisa diuji.
 */

import { mediaKind, normalizeParamValue, resolveChatMode } from './params.ts'

export interface NoteInput {
  chat?: string | null
  chatId?: string | null
  chatBg?: string | null
  chatCrop?: string | null
  media?: string | null
  mediaAudio?: string | null
  minus?: string | null
  /** Tema aktif sedang memakai palet gelap. */
  themeIsDark?: boolean
  /** Scene yang dibuka adalah halaman ending. */
  isEndingScene?: boolean
}

const CHAT_MODE_LABEL = {
  hidden: 'disembunyikan (chat=off)',
  iframe: 'iframe YouTube',
  box: 'OBS box'
} as const

export function builderNotes(input: NoteInput): string[] {
  const mode = resolveChatMode(input.chat, input.chatId)
  const notes = ['Mode chat efektif: ' + CHAT_MODE_LABEL[mode] + '.']

  const chat = String(input.chat ?? '').trim().toLowerCase()
  const chatId = normalizeParamValue('chatId', input.chatId)
  const chatBg = String(input.chatBg ?? '').trim().toLowerCase()
  const crop = normalizeParamValue('chatCrop', input.chatCrop)

  if (/^https?:/i.test(chatId)) {
    notes.push('chatId harus video ID saja, bukan URL lengkap.')
  }
  if (chat === 'box' && chatId) {
    notes.push('chat=box membuat chatId diabaikan.')
  }
  if (chat === 'off' && chatId) {
    notes.push('chat=off menyembunyikan panel, chatId tidak dipakai.')
  }
  if (crop && mode !== 'iframe') {
    notes.push('chatCrop hanya bekerja saat iframe YouTube aktif.')
  }
  if (chatBg === 'transparent' && mode === 'iframe') {
    notes.push('chatBg=transparent hanya berlaku di mode OBS box.')
  }

  const media = normalizeParamValue('media', input.media)
  const mediaAudio = normalizeParamValue('mediaAudio', input.mediaAudio)
  if (mediaAudio && !media) {
    notes.push('mediaAudio butuh media video atau embed YouTube.')
  } else if (mediaAudio && mediaKind(media) === 'image') {
    notes.push('mediaAudio diabaikan untuk media gambar.')
  } else if (mediaAudio) {
    notes.push('Audio media bisa diblokir kebijakan autoplay; video akan fallback ke mute.')
  }

  if (input.themeIsDark && !chatBg && mode !== 'hidden') {
    notes.push('Tema gelap otomatis memakai tone chat gelap.')
  }

  const minus = normalizeParamValue('minus', input.minus)
  if (!minus || Number.parseFloat(minus) === 0) {
    notes.push(
      input.isEndingScene
        ? 'minus kosong/0 menyembunyikan pill countdown offline.'
        : 'minus kosong/0 menyembunyikan countdown.'
    )
  }

  return notes
}
