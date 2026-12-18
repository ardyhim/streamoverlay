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

function extractStyleSource(html: string): string {
  const blocks: string[] = []
  const re = /<style\b[^>]*>([\s\S]*?)<\/style>/gi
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

// ---------------------------------------------------------------------------
// Deteksi opsi tema per overlay
// ---------------------------------------------------------------------------

const RESERVED_THEME_VALUES = new Set(['all', 'auto', 'default'])
const THEME_VALUE_RE = /^[a-z0-9][a-z0-9_-]*$/i

function normalizeThemeValue(raw: string | null | undefined): string {
  const value = String(raw ?? '').trim().toLowerCase()
  if (!value || value.length > 32) return ''
  if (RESERVED_THEME_VALUES.has(value)) return ''
  if (!THEME_VALUE_RE.test(value)) return ''
  return value
}

function skipTrivia(src: string, start: number): number {
  let i = start
  while (i < src.length) {
    const ch = src[i]
    if (/\s/.test(ch)) {
      i++
      continue
    }
    if (ch === '/' && src[i + 1] === '/') {
      const nl = src.indexOf('\n', i + 2)
      i = nl < 0 ? src.length : nl + 1
      continue
    }
    if (ch === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2)
      i = end < 0 ? src.length : end + 2
      continue
    }
    break
  }
  return i
}

function readQuoted(src: string, start: number): { value: string; end: number } | null {
  const quote = src[start]
  if (quote !== '"' && quote !== "'" && quote !== '`') return null
  let value = ''
  let i = start + 1
  while (i < src.length) {
    const ch = src[i]
    if (ch === '\\') {
      value += src[i + 1] ?? ''
      i += 2
      continue
    }
    if (ch === quote) return { value, end: i + 1 }
    value += ch
    i++
  }
  return null
}

/** Lewati satu nilai JS sampai koma/penutup di kedalaman nol. */
function skipBalancedValue(src: string, start: number, stopChars: string): number {
  let i = start
  let depth = 0
  while (i < src.length) {
    const ch = src[i]
    if (ch === '"' || ch === "'" || ch === '`') {
      const quoted = readQuoted(src, i)
      if (quoted) {
        i = quoted.end
        continue
      }
    }
    if (ch === '/' && (src[i + 1] === '/' || src[i + 1] === '*')) {
      i = skipTrivia(src, i)
      continue
    }
    if (depth === 0 && stopChars.includes(ch)) return i
    if (ch === '{' || ch === '[' || ch === '(') {
      depth++
      i++
      continue
    }
    if (ch === '}' || ch === ']' || ch === ')') {
      if (depth > 0) depth--
      i++
      continue
    }
    i++
  }
  return i
}

interface ObjectEntry {
  key: string
  stringValue: string | null
}

function parseObjectEntries(src: string, start: number): ObjectEntry[] {
  const entries: ObjectEntry[] = []
  let i = start + 1
  while (i < src.length) {
    i = skipTrivia(src, i)
    if (i >= src.length || src[i] === '}') break
    if (src[i] === ',') {
      i++
      continue
    }
    if (src[i] === '.' && src[i + 1] === '.' && src[i + 2] === '.') {
      i = skipBalancedValue(src, i, ',}')
      continue
    }

    let key = ''
    if (src[i] === '"' || src[i] === "'") {
      const quoted = readQuoted(src, i)
      if (!quoted) break
      key = quoted.value
      i = quoted.end
    } else {
      const match = /^[A-Za-z_$][A-Za-z0-9_$]*/.exec(src.slice(i))
      if (!match) {
        i = skipBalancedValue(src, i, ',}')
        continue
      }
      key = match[0]
      i += key.length
    }

    i = skipTrivia(src, i)
    if (src[i] !== ':') {
      i = skipBalancedValue(src, i, ',}')
      continue
    }
    i = skipTrivia(src, i + 1)

    let stringValue: string | null = null
    if (src[i] === '"' || src[i] === "'" || src[i] === '`') {
      const quoted = readQuoted(src, i)
      if (quoted) {
        stringValue = quoted.value
        i = quoted.end
      }
    } else {
      i = skipBalancedValue(src, i, ',}')
    }
    entries.push({ key, stringValue })
  }
  return entries
}

function parseArrayEntries(src: string, start: number): string[] {
  const values: string[] = []
  let i = start + 1
  while (i < src.length) {
    i = skipTrivia(src, i)
    if (i >= src.length || src[i] === ']') break
    if (src[i] === ',') {
      i++
      continue
    }
    if (src[i] === '{') {
      const entries = parseObjectEntries(src, i)
      for (const preferred of ['id', 'name', 'key', 'slug']) {
        const entry = entries.find((item) => item.key === preferred && item.stringValue)
        if (entry?.stringValue) {
          values.push(entry.stringValue)
          break
        }
      }
      i = skipBalancedValue(src, i, ',]')
      continue
    }
    if (src[i] === '"' || src[i] === "'" || src[i] === '`') {
      const quoted = readQuoted(src, i)
      if (!quoted) break
      values.push(quoted.value)
      i = quoted.end
      continue
    }
    i = skipBalancedValue(src, i, ',]')
  }
  return values
}

function parseThemeContainer(src: string, start: number): string[] {
  const i = skipTrivia(src, start)
  if (src[i] === '{') {
    return parseObjectEntries(src, i).map((entry) => entry.key)
  }
  if (src[i] === '[') return parseArrayEntries(src, i)
  return []
}

function isThemeContainerName(name: string): boolean {
  if (/alias/i.test(name)) return false
  const normalized = name.toLowerCase().replace(/[_-]/g, '')
  return /^(?:valid)?(?:themes|palettes|themeconfigs?|themepalettes?|themeorder|themelist|themenames?|themekeys?|paletteorder)$/.test(
    normalized
  )
}

const THEME_PARAM_READ =
  /(?:params?\.get|getParam|cleanParam|readParam|queryParam|searchParam|param|paramStr|flag|has)\s*\(\s*["']theme["']\s*\)/

interface Declaration {
  name: string
  rhs: string
}

function readDeclarationRhs(src: string, start: number): string {
  let i = start
  let depth = 0
  while (i < src.length) {
    const ch = src[i]
    if (ch === '"' || ch === "'" || ch === '`') {
      const quoted = readQuoted(src, i)
      if (quoted) {
        i = quoted.end
        continue
      }
    }
    if (ch === '/' && (src[i + 1] === '/' || src[i + 1] === '*')) {
      i = skipTrivia(src, i)
      continue
    }
    if (ch === '{' || ch === '[' || ch === '(') {
      depth++
      i++
      if (i - start > 4000) break
      continue
    }
    if (ch === '}' || ch === ']' || ch === ')') {
      if (depth > 0) depth--
      i++
      continue
    }
    if (depth === 0 && (ch === ';' || ch === '\n')) break
    if (i - start > 4000) break
    i++
  }
  return src.slice(start, i)
}

function collectDeclarations(script: string): Declaration[] {
  const declarations: Declaration[] = []
  const re = /\b(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=/g
  let match = re.exec(script)
  while (match) {
    declarations.push({
      name: match[1] ?? '',
      rhs: readDeclarationRhs(script, match.index + match[0].length)
    })
    match = re.exec(script)
  }
  return declarations
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function collectThemeVariables(declarations: Declaration[]): Set<string> {
  const vars = new Set<string>()
  for (let pass = 0; pass < 4; pass++) {
    let changed = false
    for (const declaration of declarations) {
      if (!declaration.name || vars.has(declaration.name)) continue
      const direct = THEME_PARAM_READ.test(declaration.rhs)
      let derived = false
      if (!direct && vars.size) {
        for (const name of vars) {
          if (new RegExp('\\b' + escapeRegExp(name) + '\\b').test(declaration.rhs)) {
            derived = true
            break
          }
        }
      }
      if (direct || derived) {
        vars.add(declaration.name)
        changed = true
      }
    }
    if (!changed) break
  }
  return vars
}

function mentionsTheme(text: string, themeVars: Set<string>): boolean {
  if (THEME_PARAM_READ.test(text)) return true
  if (/\b[A-Za-z_$][A-Za-z0-9_$]*(?:theme|palette)[A-Za-z0-9_$]*\b/i.test(text)) return true
  for (const word of text.match(/[A-Za-z_$][A-Za-z0-9_$]*/g) ?? []) {
    if (themeVars.has(word)) return true
  }
  return false
}

/**
 * Deteksi nilai parameter `theme` (atau `data-palette`) yang benar-benar
 * dikenali sebuah overlay, terurut dengan nilai default di posisi pertama.
 *
 * Sumber nilai: peta/daftar tema di <script> (`THEMES`, `THEME_CONFIGS`,
 * `validThemes`, ...), selector CSS `[data-theme=...]`/`[data-palette=...]`,
 * atribut default di <html>/<body>, dan perbandingan literal di sekitar
 * pembacaan parameter `theme`. Alias tidak dimasukkan karena bukan varian
 * kanonik yang perlu ditawarkan builder.
 */
export function detectThemeOptions(html: string): string[] {
  if (!detectParamSupport(html).includes('theme')) return []

  const script = extractScriptSource(html)
  const style = extractStyleSource(html)
  const declarations = collectDeclarations(script)

  const containerValues: string[] = []
  for (const declaration of declarations) {
    if (!isThemeContainerName(declaration.name)) continue
    const declRe = new RegExp(
      '\\b(?:const|let|var)\\s+' + escapeRegExp(declaration.name) + '\\s*=',
      'g'
    )
    let match = declRe.exec(script)
    while (match) {
      const parsed = parseThemeContainer(script, match.index + match[0].length)
      for (const raw of parsed) {
        const value = normalizeThemeValue(raw)
        if (value) containerValues.push(value)
      }
      match = declRe.exec(script)
    }
  }

  const rootCandidates: string[] = []
  const rootTagRe = /<(?:html|body)\b[^>]*>/gi
  let rootMatch = rootTagRe.exec(html)
  while (rootMatch) {
    const tag = rootMatch[0]
    // data-palette adalah nama varian; data-theme bisa berupa polaritas saja.
    const paletteMatch = /\bdata-palette\s*=\s*["']([^"']+)["']/i.exec(tag)
    const themeMatch = /\bdata-theme\s*=\s*["']([^"']+)["']/i.exec(tag)
    const value = normalizeThemeValue(paletteMatch?.[1] ?? themeMatch?.[1])
    if (value) rootCandidates.push(value)
    rootMatch = rootTagRe.exec(html)
  }

  const cssPaletteValues: string[] = []
  const cssThemeValues: string[] = []
  const cssRe = /\[\s*data-(theme|palette)\s*=\s*["']([^"']+)["']\s*\]/gi
  let cssMatch = cssRe.exec(style)
  while (cssMatch) {
    const value = normalizeThemeValue(cssMatch[2])
    if (value) {
      if ((cssMatch[1] ?? '').toLowerCase() === 'palette') cssPaletteValues.push(value)
      else cssThemeValues.push(value)
    }
    cssMatch = cssRe.exec(style)
  }
  const cssValues = cssPaletteValues.length ? cssPaletteValues : cssThemeValues

  const classValues: string[] = []
  const classRe = /\bclassList\.(?:add|toggle|remove)\(\s*["']theme-([a-z0-9_-]+)["']/gi
  let classMatch = classRe.exec(script)
  while (classMatch) {
    const value = normalizeThemeValue(classMatch[1])
    if (value) classValues.push(value)
    classMatch = classRe.exec(script)
  }

  const themeVars = collectThemeVariables(declarations)
  const comparedValues: string[] = []
  const defaultCandidates: string[] = []
  let supportsAll = false

  const fallbackRe =
    /(?:params?\.get|getParam|cleanParam|readParam|queryParam|searchParam|param|paramStr|flag|has)\s*\(\s*["']theme["']\s*\)[^;\n]{0,100}?(?:\|\||\?\?)\s*["']([^"']*)["']/g
  let fallbackMatch = fallbackRe.exec(script)
  while (fallbackMatch) {
    const value = normalizeThemeValue(fallbackMatch[1])
    if (value) defaultCandidates.push(value)
    fallbackMatch = fallbackRe.exec(script)
  }

  const directAllRe = new RegExp(
    '(?:' + THEME_PARAM_READ.source + ')[^;\\n]{0,80}?(?:===|!==|==|!=)\\s*["\']all["\']' +
      '|["\']all["\']\\s*(?:===|!==|==|!=)[^;\\n]{0,80}?(?:' + THEME_PARAM_READ.source + ')',
    'i'
  )
  if (directAllRe.test(script)) supportsAll = true

  const ternaryRe = /([^;\n]{0,220}\?)\s*(["'])([^"']*)\2\s*:\s*(["'])([^"']*)\4/g
  let ternaryMatch = ternaryRe.exec(script)
  while (ternaryMatch) {
    const condition = ternaryMatch[1] ?? ''
    if (mentionsTheme(condition, themeVars)) {
      const rawFirst = (ternaryMatch[3] ?? '').trim().toLowerCase()
      const rawSecond = (ternaryMatch[5] ?? '').trim().toLowerCase()
      if (rawFirst === 'all' || rawSecond === 'all') supportsAll = true
      const first = normalizeThemeValue(rawFirst)
      const second = normalizeThemeValue(rawSecond)
      if (first) comparedValues.push(first)
      if (second) {
        comparedValues.push(second)
        defaultCandidates.push(second)
      }
    }
    ternaryMatch = ternaryRe.exec(script)
  }

  const compareRe = /\b([A-Za-z_$][A-Za-z0-9_$]*)\s*(?:===|!==|==|!=)\s*(["'])([^"']+)\2/g
  let compareMatch = compareRe.exec(script)
  while (compareMatch) {
    const name = compareMatch[1] ?? ''
    const rawValue = (compareMatch[3] ?? '').trim().toLowerCase()
    if (rawValue === 'all' && (themeVars.has(name) || /theme|palette/i.test(name))) {
      supportsAll = true
      compareMatch = compareRe.exec(script)
      continue
    }
    const value = normalizeThemeValue(rawValue)
    if (value && (themeVars.has(name) || /theme|palette/i.test(name))) {
      comparedValues.push(value)
    }
    compareMatch = compareRe.exec(script)
  }

  const reverseCompareRe = /(["'])([^"']+)\1\s*(?:===|!==|==|!=)\s*([A-Za-z_$][A-Za-z0-9_$]*)/g
  let reverseMatch = reverseCompareRe.exec(script)
  while (reverseMatch) {
    const rawValue = (reverseMatch[2] ?? '').trim().toLowerCase()
    const name = reverseMatch[3] ?? ''
    if (rawValue === 'all' && (themeVars.has(name) || /theme|palette/i.test(name))) {
      supportsAll = true
      reverseMatch = reverseCompareRe.exec(script)
      continue
    }
    const value = normalizeThemeValue(rawValue)
    if (value && (themeVars.has(name) || /theme|palette/i.test(name))) {
      comparedValues.push(value)
    }
    reverseMatch = reverseCompareRe.exec(script)
  }

  const ordered: string[] = []
  const add = (value: string | undefined) => {
    if (value && !ordered.includes(value)) ordered.push(value)
  }
  const hasContainer = containerValues.length > 0
  for (const value of containerValues) add(value)
  for (const value of rootCandidates) add(value)
  for (const value of cssValues) add(value)
  // Bila overlay punya tabel tema kanonik, literal perbandingan biasanya berisi
  // alias (mis. light/cream -> paper) sehingga tidak perlu ditawarkan.
  if (!hasContainer) {
    for (const value of comparedValues) add(value)
  }
  for (const value of classValues) add(value)

  if (!ordered.length) return []

  // Overlay dua tema yang hanya mengecek `theme === "dark"` secara implisit
  // memakai tema terang sebagai default.
  if (ordered.length === 1 && ordered[0] === 'dark') ordered.unshift('light')

  const defaultTheme =
    rootCandidates.find((value) => ordered.includes(value)) ||
    defaultCandidates.find((value) => ordered.includes(value)) ||
    containerValues.find((value) => ordered.includes(value)) ||
    (ordered.includes('light') ? 'light' : ordered[0])

  const result = [defaultTheme, ...ordered.filter((value) => value !== defaultTheme)]
  if (supportsAll && result.length > 1) result.push('all')
  return result
}
