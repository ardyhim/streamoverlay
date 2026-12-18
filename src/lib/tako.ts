/**
 * Pengisian placeholder Tako `{{...}}` dengan data dummy untuk pratinjau.
 * Overlay tetap template asli (placeholder utuh) yang ditempel ke dashboard Tako;
 * hanya salinan untuk preview yang diisi.
 */

const TOKEN = /\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g

// Nilai JSON dan angka ditempel mentah karena template memakainya di luar
// string literal (mis. `const steps = {{steps}};` atau `const endAt = {{timerEndAt}};`).
const RAW_JSON_TOKENS = new Set(['queue', 'steps', 'rankings'])
const RAW_NUMBER_TOKENS = new Set([
  'timerEndAt',
  'timerAddedMs',
  'overallPercentage',
  'stepIndex',
  'stepCount',
  'percentage'
])

function rawTokenValue(key: string, value: string): string | null {
  if (RAW_JSON_TOKENS.has(key)) return value
  if (RAW_NUMBER_TOKENS.has(key) && /^-?\d+(?:\.\d+)?$/.test(value.trim())) return value.trim()
  return null
}

export function escapeHtml(value: unknown): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function escapeJs(value: unknown): string {
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
    .replace(/<\/script/gi, '<\\/script')
}

export function replaceTokens(
  text: string,
  values: Record<string, string>,
  escape: (value: string) => string
): string {
  return text.replace(TOKEN, (_match, key: string) => {
    if (!Object.hasOwn(values, key)) return ''
    const raw = rawTokenValue(key, values[key])
    return raw ?? escape(values[key])
  })
}

/**
 * Isi placeholder dengan escaping berbeda untuk markup dan <script>.
 * Nilai di dalam <script> di-escape sebagai string JS supaya tanda kutip
 * dan newline tidak merusak template.
 */
export function fillTako(html: string, values: Record<string, string>): string {
  let out = ''
  let index = 0
  const scriptRe = /<script\b[^>]*>[\s\S]*?<\/script>/gi
  let match = scriptRe.exec(html)

  while (match) {
    out += replaceTokens(html.slice(index, match.index), values, escapeHtml)
    const block = match[0]
    const openEnd = block.indexOf('>') + 1
    const closeStart = block.toLowerCase().lastIndexOf('</script>')
    out += block.slice(0, openEnd)
    out += replaceTokens(block.slice(openEnd, closeStart), values, escapeJs)
    out += block.slice(closeStart)
    index = match.index + block.length
    match = scriptRe.exec(html)
  }

  out += replaceTokens(html.slice(index), values, escapeHtml)
  return out
}

/** Tako menyajikan template dari domainnya; <base> menjaga aset relatif tetap benar di srcdoc. */
export function withBase(html: string, baseHref: string): string {
  if (/<base\b/i.test(html)) return html
  const tag = '<base href="' + escapeHtml(baseHref) + '" />'
  const head = /<head\b[^>]*>/i.exec(html)
  if (head) return html.replace(head[0], head[0] + '\n  ' + tag)
  return tag + '\n' + html
}

export function formatClock(seconds: number | string): string {
  const total = Math.max(0, Math.floor(Number(seconds) || 0))
  const minutes = Math.floor(total / 60)
  const rest = total % 60
  return `${minutes < 10 ? '0' : ''}${minutes}:${rest < 10 ? '0' : ''}${rest}`
}

export interface TakoQueueItem {
  title: string
  artist: string
  senderName: string
  senderBadges?: string
  duration: number
  formattedDuration: string
}

export interface TakoStep {
  title: string
  percentage: number
  isActive: boolean
}

export interface TakoRanking {
  name: string
  badges?: string
  formattedAmount: string
}

export const TAKO_DUMMY = {
  gifterName: 'Budi Santoso',
  gifterPicture: 'https://i.pravatar.cc/160?img=12',
  formattedAmount: 'Rp 50.000',
  amount: '50000',
  gifterBadges: 'Tako Verified Creator, VTuber',
  isGifterVerified: 'true',
  mediaDuration: '8',
  message: 'Semangat terus! Karyanya keren.',
  showTimestamp: 'true',
  timestamp: '20:41',
  songTitle: 'Midnight City',
  songArtist: 'M83',
  songCoverArtUrl: 'https://picsum.photos/seed/tako-song/160/160',
  requesterName: 'Budi Santoso',
  requesterPicture: 'https://i.pravatar.cc/160?img=12',
  requesterBadges: 'Tako Verified Creator, VTuber',
  songDuration: '244',
  songProgress: '34',
  queue: [
    { title: 'Levitating', artist: 'Dua Lipa', senderName: 'Rina', senderBadges: 'VTuber', duration: 203, formattedDuration: '03:23' },
    { title: 'Blinding Lights', artist: 'The Weeknd', senderName: 'Asep', duration: 200, formattedDuration: '03:20' },
    { title: 'Sunflower', artist: 'Post Malone', senderName: 'Tami', senderBadges: 'Tako Verified Creator', duration: 158, formattedDuration: '02:38' }
  ] satisfies TakoQueueItem[],
  title: 'Target Bulanan',
  stepIndex: '2',
  stepCount: '4',
  stepTitle: 'Lighting Setup',
  formattedCurrentAmount: 'Rp 1.700.000',
  formattedTargetAmount: 'Rp 5.000.000',
  formattedStepProgress: 'Rp 170.000',
  formattedStepTarget: 'Rp 500.000',
  overallPercentage: '34',
  steps: [
    { title: 'Mic Upgrade', percentage: 100, isActive: false },
    { title: 'Lighting Setup', percentage: 34, isActive: true },
    { title: 'Kursi Ergonomis', percentage: 0, isActive: false },
    { title: 'Kamera Kedua', percentage: 0, isActive: false }
  ] satisfies TakoStep[],
  rankings: [
    { name: 'Rina Kartika', badges: 'Tako Verified Creator, VTuber', formattedAmount: 'Rp 1.500.000' },
    { name: 'Asep Sunandar', badges: 'Rich Rich Club', formattedAmount: 'Rp 1.000.000' },
    { name: 'Tami Lestari', badges: 'Tako Verified Creator', formattedAmount: 'Rp 750.000' },
    { name: 'Dewi Anggraini', badges: 'VTuber', formattedAmount: 'Rp 500.000' }
  ] satisfies TakoRanking[],
  timerMinutes: '45',
  timerAdded: '+10:00',
  timerAddedMs: '600000',
  isEnabled: 'true'
}

/** Nilai mentah dari form builder (semua string, boleh kosong). */
export interface TakoRaw {
  name?: string
  amount?: string
  duration?: string
  message?: string
  songTitle?: string
  songArtist?: string
  songRequester?: string
  songDuration?: string
  songProgress?: string
  title?: string
  stepTitle?: string
  stepIndex?: string
  stepCount?: string
  overallPercentage?: string
  timerMinutes?: string
}

function defaultTakoTitle(file: string | null | undefined): string {
  const name = String(file ?? '').toLowerCase()
  if (name.includes('leaderboard')) return 'Top Supporters'
  if (name.includes('timer')) return 'Timer Stream'
  if (name.includes('milestone')) return 'Target Bulanan'
  return TAKO_DUMMY.title
}

export function takoValuesFromRaw(
  raw: TakoRaw | null | undefined,
  file?: string | null
): Record<string, string> {
  const source = raw ?? {}
  const name = String(source.name ?? '').trim()
  const amountText = String(source.amount ?? '').trim()
  const duration = String(source.duration ?? '').trim()
  const message = String(source.message ?? '').trim()
  const digits = amountText.replace(/[^\d]/g, '')

  const songTitle = String(source.songTitle ?? '').trim()
  const songArtist = String(source.songArtist ?? '').trim()
  const requester = String(source.songRequester ?? '').trim()

  const rawSongDuration = String(source.songDuration ?? '').trim()
  const songDuration =
    rawSongDuration === ''
      ? Number(TAKO_DUMMY.songDuration)
      : Math.max(1, Math.round(Number.parseFloat(rawSongDuration) || 1))

  const rawProgress = String(source.songProgress ?? '').trim()
  const progress =
    rawProgress === ''
      ? Number(TAKO_DUMMY.songProgress)
      : Math.min(100, Math.max(0, Number.parseFloat(rawProgress) || 0))

  const elapsed = Math.round((songDuration * progress) / 100)

  const title = String(source.title ?? '').trim() || defaultTakoTitle(file)
  const stepTitle = String(source.stepTitle ?? '').trim() || TAKO_DUMMY.stepTitle
  const rawStepCount = String(source.stepCount ?? '').trim()
  const stepCount =
    rawStepCount === ''
      ? Number(TAKO_DUMMY.stepCount)
      : Math.min(12, Math.max(1, Math.round(Number.parseFloat(rawStepCount) || 1)))
  const rawStepIndex = String(source.stepIndex ?? '').trim()
  const stepIndex =
    rawStepIndex === ''
      ? Math.max(1, Math.min(stepCount, Number(TAKO_DUMMY.stepIndex) || 1))
      : Math.min(stepCount, Math.max(1, Math.round(Number.parseFloat(rawStepIndex) || 1)))
  const rawOverall = String(source.overallPercentage ?? '').trim()
  const overallPercentage =
    rawOverall === ''
      ? Number(TAKO_DUMMY.overallPercentage)
      : Math.min(100, Math.max(0, Number.parseFloat(rawOverall) || 0))
  const activeStepPercentage = Math.round(overallPercentage)
  const steps = Array.from({ length: stepCount }, (_, index) => {
    const position = index + 1
    const fallback = TAKO_DUMMY.steps[index]
    return {
      title:
        position === stepIndex ? stepTitle : fallback?.title ?? 'Langkah ' + position,
      percentage:
        position < stepIndex ? 100 : position === stepIndex ? activeStepPercentage : 0,
      isActive: position === stepIndex
    }
  })

  const rawTimer = String(source.timerMinutes ?? '').trim()
  const timerMinutes =
    rawTimer === ''
      ? Number(TAKO_DUMMY.timerMinutes)
      : Math.min(1440, Math.max(1, Number.parseFloat(rawTimer) || 1))
  const timerEndAt = Date.now() + Math.round(timerMinutes * 60 * 1000)
  const milestone = /milestone/i.test(String(file ?? ''))

  return {
    gifterName: name || TAKO_DUMMY.gifterName,
    gifterPicture: TAKO_DUMMY.gifterPicture,
    formattedAmount: amountText || TAKO_DUMMY.formattedAmount,
    amount: digits || TAKO_DUMMY.amount,
    gifterBadges: TAKO_DUMMY.gifterBadges,
    isGifterVerified: TAKO_DUMMY.isGifterVerified,
    mediaDuration: duration || TAKO_DUMMY.mediaDuration,
    // Pesan dikosongkan kalau user mengosongkannya: alert tanpa pesan itu sah.
    message,
    showTimestamp: TAKO_DUMMY.showTimestamp,
    timestamp: TAKO_DUMMY.timestamp,

    songTitle: songTitle || TAKO_DUMMY.songTitle,
    songArtist: songArtist || TAKO_DUMMY.songArtist,
    songCoverArtUrl: TAKO_DUMMY.songCoverArtUrl,
    requesterName: requester || TAKO_DUMMY.requesterName,
    requesterPicture: TAKO_DUMMY.requesterPicture,
    requesterBadges: TAKO_DUMMY.requesterBadges,
    isRequesterVerified: 'true',
    isPlaying: 'true',
    isPaused: 'false',
    isInGap: 'false',
    error: '',
    gapText: '',
    elapsed: String(elapsed),
    duration: String(songDuration),
    formattedElapsed: formatClock(elapsed),
    formattedDuration: formatClock(songDuration),
    progressPercent: String(progress),
    percentage: milestone ? String(activeStepPercentage) : String(progress),
    queue: JSON.stringify(TAKO_DUMMY.queue),

    title,
    stepTitle,
    stepIndex: String(stepIndex),
    stepCount: String(stepCount),
    formattedCurrentAmount: TAKO_DUMMY.formattedCurrentAmount,
    formattedTargetAmount: TAKO_DUMMY.formattedTargetAmount,
    formattedStepProgress: TAKO_DUMMY.formattedStepProgress,
    formattedStepTarget: TAKO_DUMMY.formattedStepTarget,
    overallPercentage: String(activeStepPercentage),
    steps: JSON.stringify(steps),

    rankings: JSON.stringify(TAKO_DUMMY.rankings),
    timerEndAt: String(timerEndAt),
    timerAddedMs: TAKO_DUMMY.timerAddedMs,
    timerAdded: TAKO_DUMMY.timerAdded,
    isEnabled: TAKO_DUMMY.isEnabled
  }
}

/** URL browser source placeholder untuk export OBS (overlay key diisi manual). */
export function takoPlaceholderUrl(file: string): string {
  const name = String(file ?? '').toLowerCase()
  const overlay = name.includes('songshare') ? 'songshare' : name.includes('alert') ? 'alert-mediashare' : ''
  return 'https://tako.id/overlay' + (overlay ? '/' + overlay : '') + '?overlay_key=ISI_OVERLAY_KEY'
}
