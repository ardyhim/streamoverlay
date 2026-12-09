/**
 * Daftar parameter URL baku sesuai AGENTS.md §4.
 * Modul ini sengaja bebas dari DOM supaya bisa dipakai builder, test,
 * dan script manifest di build time.
 */

export const PARAMS = [
  'streamer',
  'ig',
  'tt',
  'yt',
  'title',
  'theme',
  'bg',
  'chat',
  'chatId',
  'chatBg',
  'chatCrop',
  'media',
  'mediaAudio',
  'minus'
] as const

export type ParamKey = (typeof PARAMS)[number]

export type ParamValues = Partial<Record<ParamKey, string>>

/** Alias lama; hanya untuk kompatibilitas, nama baku tetap dipakai di URL baru. */
export const PARAM_ALIASES: Record<ParamKey, readonly string[]> = {
  streamer: ['streamer', 'name', 'user'],
  ig: ['ig', 'instagram'],
  tt: ['tt', 'tiktok'],
  yt: ['yt', 'youtube'],
  title: ['title'],
  theme: ['theme'],
  bg: ['bg', 'transparent'],
  chat: ['chat', 'chatMode', 'chatmode', 'showChat', 'chatbox'],
  chatId: ['chatId', 'v'],
  chatBg: ['chatBg', 'chatmode'],
  chatCrop: ['chatCrop'],
  media: ['media', 'img', 'video'],
  mediaAudio: ['mediaAudio'],
  minus: ['minus', 'minutes', 'min', 'seconds', 'sec']
}

const HANDLE_KEYS: readonly ParamKey[] = ['streamer', 'ig', 'tt', 'yt']

/** Nama fungsi yang dianggap "membaca parameter" saat memindai script overlay. */
export const PARAM_READERS =
  /^(get|getParam|cleanParam|readValue|param|paramStr|params|pick|flag|number|has|queryParam|searchParam|paramValue|readParam)$/i

export function normalizeParamValue(key: ParamKey, value: unknown): string {
  let out = String(value ?? '').trim()
  if (!out) return ''
  if (HANDLE_KEYS.includes(key)) out = out.replace(/^@+/, '')
  if (key === 'minus') {
    const num = Number.parseFloat(out)
    if (!Number.isFinite(num) || num < 0) return ''
    out = String(num)
  }
  return out
}

/** Normalisasi sekaligus buang nilai kosong, urut sesuai PARAMS. */
export function pickParamValues(raw: ParamValues | Record<string, unknown> | null | undefined): ParamValues {
  const out: ParamValues = {}
  if (!raw) return out
  for (const key of PARAMS) {
    const value = normalizeParamValue(key, raw[key])
    if (value) out[key] = value
  }
  return out
}

export function buildQuery(values: ParamValues | null | undefined): string {
  const picked = pickParamValues(values)
  const query = new URLSearchParams()
  for (const key of PARAMS) {
    const value = picked[key]
    if (value) query.set(key, value)
  }
  return query.toString()
}

export type ChatMode = 'hidden' | 'box' | 'iframe'

/**
 * Urutan resolusi `chat` (AGENTS.md §4.2):
 * off/none/hide → sembunyikan, box → paksa OBS box, selain itu iframe bila chatId ada.
 */
export function resolveChatMode(chat: string | null | undefined, chatId: string | null | undefined): ChatMode {
  const mode = String(chat ?? '').trim().toLowerCase()
  if (mode === 'off' || mode === 'none' || mode === 'hide') return 'hidden'
  if (mode === 'box') return 'box'
  return normalizeParamValue('chatId', chatId) ? 'iframe' : 'box'
}

export function isEnding(file: string): boolean {
  return /ending/i.test(file)
}

const IMAGE_EXT = /\.(jpe?g|png|webp|gif|avif|svg)(\?|#|$)/i
const VIDEO_EXT = /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i
const YOUTUBE_URL = /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/))|(?:youtu\.be\/)/i

export type MediaKind = 'youtube' | 'video' | 'image'

export function isImageMedia(url: string): boolean {
  return IMAGE_EXT.test(url)
}

export function isVideoMedia(url: string): boolean {
  return VIDEO_EXT.test(url)
}

export function isYouTubeUrl(url: string): boolean {
  return YOUTUBE_URL.test(url)
}

/** Scene memperlakukan nilai tak dikenal sebagai gambar (AGENTS.md §4.2). */
export function mediaKind(url: string): MediaKind {
  if (isYouTubeUrl(url)) return 'youtube'
  if (isVideoMedia(url)) return 'video'
  return 'image'
}

/** `chatCrop` hanya berlaku untuk iframe YouTube (AGENTS.md §4.2). */
export function chatCropLevel(value: string | null | undefined): number {
  const num = Number.parseInt(String(value ?? '').trim(), 10)
  if (!Number.isFinite(num) || num <= 0) return 0
  return Math.min(num, 3)
}

export function liveChatUrl(chatId: string, options: { dark?: boolean } = {}): string {
  const id = chatId.trim()
  const base = id
    ? 'https://www.youtube.com/live_chat?is_popout=1&v=' + encodeURIComponent(id)
    : 'https://www.youtube.com/live_chat?is_popout=1'
  return options.dark ? base + '&dark_theme=1' : base
}
