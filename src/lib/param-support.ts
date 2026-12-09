/**
 * Deteksi parameter baku yang benar-benar dibaca sebuah overlay.
 *
 * Overlay tetap HTML statis tanpa build step (AGENTS.md §1), jadi satu-satunya
 * cara tahu parameter mana yang dipakai adalah memindai isi <script>-nya.
 * Fungsi ini dipakai saat build (script manifest) dan bisa dipakai runtime
 * sebagai fallback untuk file yang belum masuk manifest.
 */

import { PARAMS, PARAM_ALIASES, PARAM_READERS, type ParamKey } from './params.ts'

export function extractScriptSource(html: string): string {
  const blocks: string[] = []
  const re = /<script\b[^>]*>([\s\S]*?)<\/script>/gi
  let match = re.exec(html)
  while (match) {
    blocks.push(match[1] ?? '')
    match = re.exec(html)
  }
  return blocks.join('\n')
}

export function detectParamSupport(html: string): ParamKey[] {
  const source = extractScriptSource(html)

  // Sebagian overlay membaca parameter lewat daftar key dinamis, mis.
  // socialDefs = [{ key: "ig" }, ...]; params.get(s.key)
  // Literal key seperti itu tetap dihitung sebagai parameter yang dibaca.
  const dynamicKeyRead = /([A-Za-z_$][A-Za-z0-9_$]*)\s*\(\s*[A-Za-z_$][A-Za-z0-9_$]*\s*\.\s*key\s*\)/g
  let hasDynamicKeyRead = false
  let dynamicMatch = dynamicKeyRead.exec(source)
  while (dynamicMatch) {
    if (PARAM_READERS.test(dynamicMatch[1] ?? '')) {
      hasDynamicKeyRead = true
      break
    }
    dynamicMatch = dynamicKeyRead.exec(source)
  }

  return PARAMS.filter((key) =>
    PARAM_ALIASES[key].some((name) => {
      const re = new RegExp("([A-Za-z_$][A-Za-z0-9_$]*)\\s*\\(\\s*\\[?\\s*[\"']" + name + "[\"']", 'g')
      let match = re.exec(source)
      while (match) {
        if (PARAM_READERS.test(match[1] ?? '')) return true
        match = re.exec(source)
      }
      if (hasDynamicKeyRead) {
        const keyListRe = new RegExp('(?:key|param)\\s*:\\s*["\']' + name + '["\']')
        if (keyListRe.test(source)) return true
      }
      return false
    })
  )
}
