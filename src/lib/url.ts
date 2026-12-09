/**
 * Penyusunan URL overlay. Base URL selalu eksplisit supaya bisa dipakai
 * di test maupun di browser (GitHub Pages project site punya sub-path).
 */

import { buildQuery, type ParamValues } from './params.ts'

export function resolveUrl(relative: string, base: string): string {
  try {
    return new URL(relative, base).href
  } catch {
    return relative
  }
}

/** URL scene lengkap dengan query parameter baku (tanpa yang kosong). */
export function sceneUrl(themeId: string, file: string, values: ParamValues | null | undefined): string {
  const query = buildQuery(values)
  return themeId + '/' + file + (query ? '?' + query : '')
}

/** Tambah penanda unik supaya iframe preview benar-benar memuat ulang. */
export function withCacheBust(url: string, stamp: string | number): string {
  const separator = url.includes('?') ? '&' : '?'
  return url + separator + '_r=' + stamp
}

/** Base untuk URL absolut di export OBS; fallback ke GitHub Pages saat dibuka dari file://. */
export function exportBaseUrl(href: string, fallback = 'https://ardyhim.github.io/streamoverlay/'): string {
  if (/^https?:/i.test(href)) {
    try {
      return new URL('./', href).href
    } catch {
      return fallback
    }
  }
  return fallback
}
