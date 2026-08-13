/**
 * Compares the token values currently shipped in src/tailwind.css against the
 * Figma token export and writes a bucketed discrepancy report to
 * tokens/reports/token-diff.md.
 *
 * Figma source preference:
 *   1. tokens/figma/tokens.json   (Tokens Studio export — canonical)
 *   2. ../design-system-tokens-*.md at the repo root (provisional fallback)
 *
 * Usage: npm run tokens:diff
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync
} from 'node:fs'
import path from 'node:path'

const packageRoot = path.resolve(import.meta.dirname, '..')
const repoRoot = path.resolve(packageRoot, '..')
const tailwindCssPath = path.join(packageRoot, 'src/tailwind.css')
const tokensJsonPath = path.join(packageRoot, 'tokens/figma/tokens.json')
const reportDir = path.join(packageRoot, 'tokens/reports')

const AILDS_MARKER = 'AILDS STARTS HERE'

type Mode = 'light' | 'dark'
type ModeValues = Record<Mode, string>
/** name (without leading --) -> raw value, per mode */
type RawVars = Record<Mode, Map<string, string>>

const warnings: string[] = []

function warn(message: string): void {
  warnings.push(message)
}

// ---------------------------------------------------------------------------
// Value normalization
// ---------------------------------------------------------------------------

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)))
}

function hslToHex(h: number, s: number, l: number): string {
  const sat = s / 100
  const lig = l / 100
  const k = (n: number) => (n + h / 30) % 12
  const a = sat * Math.min(lig, 1 - lig)
  const f = (n: number) =>
    lig - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  const toHex = (v: number) =>
    clampByte(v * 255)
      .toString(16)
      .padStart(2, '0')
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`
}

/** Normalizes a fully-resolved CSS value for comparison. */
function normalizeValue(value: string): string {
  const v = value.trim().toLowerCase().replace(/\s+/g, ' ')
  const shortHex = v.match(/^#([0-9a-f]{3})$/)
  if (shortHex) {
    const [r, g, b] = shortHex[1]
    return `#${r}${r}${g}${g}${b}${b}`
  }
  const hsl = v.match(
    /^hsla?\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%\s*(?:,\s*([\d.]+)\s*)?\)$/
  )
  if (hsl) {
    const alpha = hsl[4] === undefined ? 1 : Number(hsl[4])
    const hex = hslToHex(Number(hsl[1]), Number(hsl[2]), Number(hsl[3]))
    return alpha >= 1 ? hex : `${hex}@${alpha}`
  }
  const rgb = v.match(
    /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/
  )
  if (rgb) {
    const alpha = rgb[4] === undefined ? 1 : Number(rgb[4])
    const toHex = (s: string) =>
      clampByte(Number(s)).toString(16).padStart(2, '0')
    const hex = `#${toHex(rgb[1])}${toHex(rgb[2])}${toHex(rgb[3])}`
    return alpha >= 1 ? hex : `${hex}@${alpha}`
  }
  return v
}

/** Interprets px/rem/unitless values as px for comparison (1rem = 16px). */
function toPx(value: string): number | null {
  const m = value.match(/^(-?[\d.]+)(px|rem)?$/)
  if (!m) return null
  const n = Number(m[1])
  return m[2] === 'rem' ? n * 16 : n
}

function valuesEqual(a: string, b: string): boolean {
  if (a === b) return true
  const pxA = toPx(a)
  const pxB = toPx(b)
  return pxA !== null && pxB !== null && Math.abs(pxA - pxB) < 0.001
}

function isColorValue(value: string): boolean {
  return (
    /^#[0-9a-f]{6}(@[\d.]+)?$/.test(value) ||
    value.startsWith('rgb') ||
    value.startsWith('hsl')
  )
}

// ---------------------------------------------------------------------------
// Current code: parse src/tailwind.css custom properties
// ---------------------------------------------------------------------------

function parseCssVars(css: string): RawVars {
  const noComments = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const vars: RawVars = { light: new Map(), dark: new Map() }
  let depth = 0
  let selectorBuffer = ''
  let currentMode: Mode | null = null
  let declBuffer = ''

  const flushDecl = (mode: Mode | null) => {
    const decl = declBuffer.trim()
    declBuffer = ''
    if (!mode || !decl.startsWith('--')) return
    const colon = decl.indexOf(':')
    if (colon === -1) return
    const name = decl.slice(2, colon).trim()
    const value = decl
      .slice(colon + 1)
      .trim()
      .replace(/\s+/g, ' ')
    vars[mode].set(name, value)
  }

  for (const char of noComments) {
    if (char === '{') {
      if (depth === 1 || depth === 0) {
        const selector = selectorBuffer.trim()
        if (/(^|\W)\.dark(\W|$)|data-theme="dark"/.test(selector))
          currentMode = 'dark'
        else if (/:root|data-theme="light"/.test(selector))
          currentMode = 'light'
        else if (!selector.startsWith('@')) currentMode = null
      }
      selectorBuffer = ''
      declBuffer = ''
      depth++
    } else if (char === '}') {
      flushDecl(currentMode)
      if (depth <= 2) currentMode = null
      depth = Math.max(0, depth - 1)
    } else if (char === ';') {
      flushDecl(currentMode)
    } else if (depth === 0 || (depth === 1 && currentMode === null)) {
      selectorBuffer += char
    } else {
      declBuffer += char
    }
  }
  return vars
}

/** Resolves var() chains within a mode (dark falls back to light). */
function resolveCssValue(
  vars: RawVars,
  mode: Mode,
  value: string,
  seen: Set<string>
): string {
  let result = value
  for (let i = 0; i < 20; i++) {
    const match = result.match(
      /var\(\s*--([a-z0-9_-]+)\s*(?:,\s*([^()]*|[^()]*\([^()]*\)[^()]*))?\)/i
    )
    if (!match) return result
    const [full, name, fallback] = match
    let replacement: string | undefined
    if (seen.has(name)) {
      warn(`Circular var() reference at --${name}`)
      replacement = 'unresolved'
    } else {
      seen.add(name)
      replacement =
        mode === 'dark'
          ? (vars.dark.get(name) ?? vars.light.get(name))
          : vars.light.get(name)
      replacement ??= fallback?.trim()
    }
    if (replacement === undefined) {
      warn(`Unresolvable var(--${name}) in "${value}"`)
      replacement = 'unresolved'
    }
    result = result.replace(full, replacement)
  }
  return result
}

function resolveAllCss(vars: RawVars): Map<string, ModeValues> {
  const resolved = new Map<string, ModeValues>()
  const names = new Set([...vars.light.keys(), ...vars.dark.keys()])
  for (const name of names) {
    const lightRaw = vars.light.get(name) ?? vars.dark.get(name) ?? ''
    const darkRaw = vars.dark.get(name) ?? lightRaw
    resolved.set(name, {
      light: normalizeValue(
        resolveCssValue(vars, 'light', lightRaw, new Set([name]))
      ),
      dark: normalizeValue(
        resolveCssValue(vars, 'dark', darkRaw, new Set([name]))
      )
    })
  }
  return resolved
}

// ---------------------------------------------------------------------------
// Figma source A: designer markdown reference (provisional)
// ---------------------------------------------------------------------------

interface FigmaTokens {
  semantic: Map<string, ModeValues>
  primitives: Map<string, string>
  sourceLabel: string
  provisional: boolean
}

function parseMarkdownTableRows(section: string): string[][] {
  return section
    .split('\n')
    .filter(line => line.startsWith('|') && !/^\|[\s|:-]+\|$/.test(line))
    .map(line =>
      line
        .split('|')
        .slice(1, -1)
        .map(cell => cell.trim().replace(/^`|`$/g, ''))
    )
    .filter(cells => cells.length >= 3 && cells[0].toLowerCase() !== 'token')
}

function varNameFromCell(cell: string): string | null {
  const m = cell.match(/var\(--([a-z0-9_-]+)\)/i)
  return m ? m[1] : null
}

function parseFigmaMarkdown(mdPath: string): FigmaTokens {
  const md = readFileSync(mdPath, 'utf8')
  const primitives = new Map<string, string>()
  const primitiveRefs = new Map<string, string>()
  const semanticRaw = new Map<string, { light: string; dark: string }>()

  const sections = md.split(/^### /m).slice(1)
  for (const section of sections) {
    const rows = parseMarkdownTableRows(section)
    for (const cells of rows) {
      if (cells.length === 3) {
        const [token, varCell, value] = cells
        const name = varNameFromCell(varCell)
        if (!name || !value.startsWith('#')) continue
        primitives.set(name, normalizeValue(value))
        primitiveRefs.set(token.replace(/\./g, '/'), name)
      } else if (cells.length >= 4) {
        const [, varCell, light, dark] = cells
        const name = varNameFromCell(varCell)
        if (name) semanticRaw.set(name, { light, dark })
      }
    }
  }

  const resolveRef = (ref: string, mode: Mode, seen: Set<string>): string => {
    if (ref.startsWith('#')) return normalizeValue(ref)
    // Non-color numeric tokens (chart opacities, angles, stroke widths)
    if (/^-?[\d.]+$/.test(ref)) return ref
    if (ref.startsWith('tokens/')) {
      const key = ref.slice('tokens/'.length).replace(/\//g, '-')
      const target = semanticRaw.get(key)
      if (!target) {
        warn(`Markdown: unresolvable semantic alias "${ref}"`)
        return 'unresolved'
      }
      if (seen.has(key)) {
        warn(`Markdown: circular alias "${ref}"`)
        return 'unresolved'
      }
      seen.add(key)
      return resolveRef(target[mode], mode, seen)
    }
    let primitiveName = primitiveRefs.get(ref)
    if (!primitiveName) {
      // `red/red-950` may be listed as `red.950` — retry with the group
      // segment stripped from the leaf.
      const collapsed = ref.replace(/^([a-z0-9]+)\/\1-/, '$1/')
      primitiveName = primitiveRefs.get(collapsed)
    }
    const hex = primitiveName ? primitives.get(primitiveName) : undefined
    if (hex === undefined) {
      warn(`Markdown: unresolvable primitive ref "${ref}"`)
      return 'unresolved'
    }
    return hex
  }

  const semantic = new Map<string, ModeValues>()
  for (const [name, refs] of semanticRaw) {
    semantic.set(name, {
      light: resolveRef(refs.light, 'light', new Set()),
      dark: resolveRef(refs.dark, 'dark', new Set())
    })
  }
  return {
    semantic,
    primitives,
    sourceLabel: path.basename(mdPath),
    provisional: true
  }
}

// ---------------------------------------------------------------------------
// Figma source B: Tokens Studio JSON export (canonical)
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function flattenTokenSet(
  node: Record<string, unknown>,
  prefix: string[],
  out: Map<string, { value: string; type: string }>
): void {
  const rawValue = node.$value ?? node.value
  if (rawValue !== undefined) {
    const rawType = node.$type ?? node.type
    out.set(prefix.join('.'), {
      value: typeof rawValue === 'string' ? rawValue : JSON.stringify(rawValue),
      type: typeof rawType === 'string' ? rawType : ''
    })
    return
  }
  for (const [key, child] of Object.entries(node)) {
    if (key.startsWith('$')) continue
    if (isRecord(child)) flattenTokenSet(child, [...prefix, key], out)
  }
}

/**
 * Parses the single-file Tokens Studio export. Structure observed in our
 * export (no $themes metadata — light/dark is encoded in the set names):
 *   SEMANTICS/light-v2, SEMANTICS/dark-v2   → semantic tokens under a
 *     top-level "tokens" group, plus "-- ARCHIVE --" (old palette, kept for
 *     alias resolution but excluded from the diff) and design-system-internals
 *   mapped/light-v2, mapped/dark-v2         → text.* / surface.* tokens
 *   PRIMITIVES/light-v2                     → the new primitive palette
 *   typography / measurements / border radius ("Mode 1") → non-color tokens
 * Aliases like {primary.primary-500} resolve against the union of all sets.
 */
function parseFigmaJson(jsonPath: string): FigmaTokens {
  const parsed: unknown = JSON.parse(readFileSync(jsonPath, 'utf8'))
  if (!isRecord(parsed)) throw new Error('tokens.json is not an object')

  const lightPaths = new Map<string, { value: string; type: string }>()
  const darkPaths = new Map<string, { value: string; type: string }>()
  const pathSet = new Map<string, string>()
  for (const [setName, setNode] of Object.entries(parsed)) {
    if (setName.startsWith('$') || !isRecord(setNode)) continue
    const target = /dark/i.test(setName) ? darkPaths : lightPaths
    const before = new Set(target.keys())
    flattenTokenSet(setNode, [], target)
    for (const p of target.keys()) {
      if (!before.has(p) && !pathSet.has(p)) pathSet.set(p, setName)
    }
  }

  const resolveAlias = (raw: string, mode: Mode, seen: Set<string>): string => {
    const aliasMatch = raw.match(/^\{([^}]+)\}$/)
    if (!aliasMatch) return normalizeValue(raw)
    const target = aliasMatch[1]
    if (seen.has(target)) return 'unresolved'
    seen.add(target)
    const entry =
      mode === 'dark'
        ? (darkPaths.get(target) ?? lightPaths.get(target))
        : lightPaths.get(target)
    if (!entry) {
      warn(`JSON: unresolvable alias "{${target}}"`)
      return 'unresolved'
    }
    return resolveAlias(entry.value, mode, seen)
  }

  const slug = (tokenPath: string): string =>
    tokenPath
      .replace(/^tokens\./, '')
      .split('.')
      .join('-')
      .replace(/\s+/g, '-')
      .toLowerCase()

  const semantic = new Map<string, ModeValues>()
  const primitives = new Map<string, string>()
  const allPaths = new Set([...lightPaths.keys(), ...darkPaths.keys()])
  for (const tokenPath of allPaths) {
    // Archived Figma tokens stay available for alias resolution only.
    if (tokenPath.startsWith('-- ARCHIVE --')) continue
    const lightEntry = lightPaths.get(tokenPath) ?? darkPaths.get(tokenPath)
    if (!lightEntry) continue
    const name = slug(tokenPath)
    const light = resolveAlias(lightEntry.value, 'light', new Set([tokenPath]))
    const darkEntry = darkPaths.get(tokenPath)
    const dark = darkEntry
      ? resolveAlias(darkEntry.value, 'dark', new Set([tokenPath]))
      : light
    if (/^PRIMITIVES/i.test(pathSet.get(tokenPath) ?? '')) {
      primitives.set(name, light)
    } else {
      semantic.set(name, { light, dark })
    }
  }
  return {
    semantic,
    primitives,
    sourceLabel: 'tokens/figma/tokens.json',
    provisional: false
  }
}

// ---------------------------------------------------------------------------
// Contrast audit
// ---------------------------------------------------------------------------

/**
 * Known foreground/background pairings (Figma semantic token names) that
 * components actually render. Audited against WCAG on every sync so a token
 * change that breaks legibility is flagged before it merges. Smallest UI
 * sizes (10–12px) count as "normal text": AA requires 4.5:1.
 *
 * Pairs marked `exempt` are accepted exceptions by team policy (disabled
 * controls are inactive components under WCAG 1.4.3; placeholders likewise
 * accepted) — they're measured for reference but never flagged.
 */
const EXEMPT = new Set(['placeholders', 'disabled controls'])
const CONTRAST_PAIRS: [fg: string, bg: string, where: string][] = [
  ['base-text', 'base-bg', 'body text on cards/inputs'],
  ['base-text', 'base-bg-page', 'body text on page background'],
  ['base-text', 'panel-bg', 'Light tag / panel text'],
  ['text-muted', 'base-bg', 'muted text'],
  ['text-muted', 'panel-bg', 'disabled tag text'],
  ['logo-text', 'base-bg', 'logo'],
  ['nav-text', 'nav-bg', 'nav items'],
  ['nav-text-sub', 'nav-bg', 'nav sub items'],
  ['nav-text', 'nav-active-bg', 'active nav item'],
  ['form-text-label', 'base-bg', 'form labels'],
  ['form-text-placeholder', 'form-field-bg', 'placeholders'],
  ['button-text-base', 'button-primary-primary-bg', 'primary button'],
  [
    'button-text-base',
    'button-primary-primary-active-bg',
    'primary button (hover/active)'
  ],
  ['button-text-base', 'button-secondary-primary-bg', 'secondary button'],
  [
    'button-text-base',
    'button-secondary-primary-active-bg',
    'secondary button (hover/active)'
  ],
  [
    'button-destruct-destruct-text',
    'button-destruct-destruct-bg',
    'destructive button'
  ],
  [
    'button-destruct-destruct-text',
    'button-destruct-destruct-hover-bg',
    'destructive button (hover)'
  ],
  ['button-mono-mono-text', 'button-mono-mono-hover-bg', 'mono button (hover)'],
  [
    'button-light-primary-light-primary-text',
    'button-light-primary-light-primary-active-bg',
    'light-primary button (active)'
  ],
  [
    'button-light-secondary-light-primary-text',
    'button-light-secondary-light-primary-active-bg',
    'light-secondary button (active)'
  ],
  [
    'button-light-destruct-light-destruct-text',
    'button-light-destruct-light-destruct-hover-bg',
    'light-destruct button (hover)'
  ],
  ['nav-text', 'nav-hover-bg', 'nav item (hover)'],
  ['success-text', 'success-hover', 'success chip (hover)'],
  ['warn-text', 'warn-hover', 'warn chip (hover)'],
  ['error-text', 'error-hover', 'error chip (hover)'],
  ['info-text', 'info-hover', 'info chip (hover)'],
  ['neutral-text', 'neutral-hover', 'neutral chip (hover)'],
  ['brand-text', 'brand-hover', 'brand chip (hover)'],
  ['disabled-disabled-text-icon', 'disabled-disabled-bg', 'disabled controls'],
  ['success-text', 'success-bg', 'success chip'],
  ['success-text-strong', 'success-bg', 'success chip (strong)'],
  ['warn-text', 'warn-bg', 'warn chip'],
  ['error-text', 'error-bg', 'error chip'],
  ['info-text', 'info-bg', 'info chip'],
  ['neutral-text', 'neutral-bg', 'neutral chip'],
  ['brand-text', 'brand-bg', 'brand chip'],
  ['accents-purple-text', 'accents-purple-bg', 'purple accent chip'],
  ['accents-teal-text', 'accents-teal-bg', 'teal accent chip'],
  ['accents-violet-text', 'accents-violet-bg', 'violet accent chip'],
  ['accents-lagoon-text', 'accents-lagoon-bg', 'lagoon accent chip'],
  ['accents-brown-text', 'accents-brown-bg', 'brown accent chip'],
  ['text-headings', 'surface-page', 'headings on page'],
  ['text-body', 'surface-card', 'body on card']
]

function relativeLuminance(hex: string): number | null {
  const m = hex.match(/^#([0-9a-f]{6})$/)
  if (!m) return null
  const channels = m[1].match(/../g)
  if (!channels) return null
  const [r, g, b] = channels
    .map(h => Number.parseInt(h, 16) / 255)
    .map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrastRatio(fg: string, bg: string): number | null {
  const lf = relativeLuminance(fg)
  const lb = relativeLuminance(bg)
  if (lf === null || lb === null) return null
  const [hi, lo] = lf > lb ? [lf, lb] : [lb, lf]
  return (hi + 0.05) / (lo + 0.05)
}

interface ContrastRow {
  pair: string
  where: string
  mode: Mode
  fg: string
  bg: string
  ratio: number
  verdict: string
}

function auditContrast(semantic: Map<string, ModeValues>): {
  flagged: ContrastRow[]
  passed: ContrastRow[]
  exempt: ContrastRow[]
  skipped: string[]
} {
  const flagged: ContrastRow[] = []
  const passed: ContrastRow[] = []
  const exempt: ContrastRow[] = []
  const skipped: string[] = []
  for (const [fgName, bgName, where] of CONTRAST_PAIRS) {
    const fg = semantic.get(fgName)
    const bg = semantic.get(bgName)
    if (!fg || !bg) {
      skipped.push(`${fgName} on ${bgName} (token missing)`)
      continue
    }
    const modes: Mode[] = ['light', 'dark']
    for (const mode of modes) {
      const ratio = contrastRatio(fg[mode], bg[mode])
      if (ratio === null) {
        skipped.push(
          `${fgName} on ${bgName} [${mode}] (non-opaque or unresolved value)`
        )
        continue
      }
      const verdict =
        ratio >= 7
          ? 'AAA'
          : ratio >= 4.5
            ? 'AA'
            : ratio >= 3
              ? 'AA large-text only'
              : 'FAIL'
      const row: ContrastRow = {
        pair: `--${fgName} on --${bgName}`,
        where,
        mode,
        fg: fg[mode],
        bg: bg[mode],
        ratio: Math.round(ratio * 100) / 100,
        verdict
      }
      if (EXEMPT.has(where)) exempt.push(row)
      else if (ratio < 4.5) flagged.push(row)
      else passed.push(row)
    }
  }
  flagged.sort((a, b) => a.ratio - b.ratio)
  return { flagged, passed, exempt, skipped }
}

// ---------------------------------------------------------------------------
// Diff
// ---------------------------------------------------------------------------

interface DiffRow {
  oldName: string
  newName: string
  values: string
}

function fmt(v: ModeValues): string {
  return v.light === v.dark ? v.light : `${v.light} / ${v.dark}`
}

function run(): void {
  const css = readFileSync(tailwindCssPath, 'utf8')
  const figmaBlock = css.split(AILDS_MARKER)[0]
  const codeVars = resolveAllCss(parseCssVars(figmaBlock))

  let figma: FigmaTokens
  if (existsSync(tokensJsonPath)) {
    figma = parseFigmaJson(tokensJsonPath)
  } else {
    const mdCandidates = readdirSync(repoRoot).filter(f =>
      /^design-system-tokens-.*\.md$/.test(f)
    )
    const latest = mdCandidates.sort().at(-1)
    if (!latest) {
      console.error(
        'No Figma source found: neither tokens/figma/tokens.json nor a design-system-tokens-*.md at the repo root.'
      )
      process.exit(1)
    }
    figma = parseFigmaMarkdown(path.join(repoRoot, latest))
  }

  // Buckets
  const matchedEqual: DiffRow[] = []
  const matchedDrift: DiffRow[] = []
  const codeOnlyColor: {
    name: string
    values: string
    renameSuggestion: string
  }[] = []
  const codeOnlyOther: string[] = []
  const figmaOnly: { name: string; values: string }[] = []

  const matchedNewNames = new Set<string>()
  const codeSemantic = new Map<string, ModeValues>()
  const codePrimitive = new Map<string, ModeValues>()
  for (const [name, values] of codeVars) {
    if (name.startsWith('tokens-')) codeSemantic.set(name, values)
    else if (name.startsWith('primitives-') || name.startsWith('_archive-v1-'))
      codePrimitive.set(name, values)
    else codeSemantic.set(name, values) // "mapped" extras like --text-headings
  }

  // Value index of figma semantic tokens, for rename suggestions
  const figmaByValue = new Map<string, string[]>()
  for (const [name, values] of figma.semantic) {
    const key = `${values.light}|${values.dark}`
    figmaByValue.set(key, [...(figmaByValue.get(key) ?? []), name])
  }

  for (const [name, values] of codeSemantic) {
    const matchKey = name.replace(/^tokens-/, '')
    const figmaValues = figma.semantic.get(matchKey)
    if (figmaValues) {
      matchedNewNames.add(matchKey)
      const row = {
        oldName: name,
        newName: matchKey,
        values: `${fmt(values)} → ${fmt(figmaValues)}`
      }
      if (
        valuesEqual(values.light, figmaValues.light) &&
        valuesEqual(values.dark, figmaValues.dark)
      )
        matchedEqual.push(row)
      else matchedDrift.push(row)
    } else if (isColorValue(values.light) || isColorValue(values.dark)) {
      const sameValue = figmaByValue.get(`${values.light}|${values.dark}`) ?? []
      codeOnlyColor.push({
        name,
        values: fmt(values),
        renameSuggestion: sameValue
          .filter(n => !matchedNewNames.has(n))
          .join(', ')
      })
    } else {
      codeOnlyOther.push(`--${name} (${fmt(values)})`)
    }
  }

  for (const [name, values] of figma.semantic) {
    if (!matchedNewNames.has(name))
      figmaOnly.push({ name, values: fmt(values) })
  }

  // Primitive palettes: match by value
  const figmaPrimitiveByValue = new Map<string, string[]>()
  for (const [name, hex] of figma.primitives) {
    figmaPrimitiveByValue.set(hex, [
      ...(figmaPrimitiveByValue.get(hex) ?? []),
      name
    ])
  }
  const primitiveMapped: DiffRow[] = []
  const primitiveRetired: { name: string; values: string }[] = []
  for (const [name, values] of codePrimitive) {
    const targets = figmaPrimitiveByValue.get(values.light)
    if (targets?.length)
      primitiveMapped.push({
        oldName: name,
        newName: targets.join(', '),
        values: values.light
      })
    else primitiveRetired.push({ name, values: fmt(values) })
  }
  const codePrimitiveValues = new Set(
    [...codePrimitive.values()].map(v => v.light)
  )
  const primitiveNew = [...figma.primitives].filter(
    ([, hex]) => !codePrimitiveValues.has(hex)
  )

  // -------------------------------------------------------------------------
  // Report
  // -------------------------------------------------------------------------
  const lines: string[] = []
  const p = (s = '') => lines.push(s)
  p('# Token diff: code (`src/tailwind.css`) vs Figma')
  p()
  p(
    `- Figma source: \`${figma.sourceLabel}\`${figma.provisional ? ' — **PROVISIONAL** (markdown reference, not the raw Tokens Studio export; regenerate once `tokens/figma/tokens.json` lands)' : ''}`
  )
  p(
    `- Code tokens compared: ${codeSemantic.size} semantic, ${codePrimitive.size} primitive (AILDS internal layer excluded)`
  )
  p(
    `- Figma tokens: ${figma.semantic.size} semantic, ${figma.primitives.size} primitive`
  )
  p()
  p('Values shown as `light / dark` (single value = same in both modes).')
  p()

  const table = (header: string[], rows: string[][]) => {
    if (rows.length === 0) {
      p('_None._')
      p()
      return
    }
    p(`| ${header.join(' | ')} |`)
    p(`|${header.map(() => '---').join('|')}|`)
    for (const row of rows) p(`| ${row.join(' | ')} |`)
    p()
  }

  p(`## 1. Value drift — same token, different value (${matchedDrift.length})`)
  p()
  p(
    'Code and Figma both define these, with different resolved values. Each one is either a Storybook-side adjustment Figma should adopt, or a Figma update the code missed. **Review with design.**'
  )
  p()
  table(
    ['Code variable', 'Figma variable', 'code → figma'],
    matchedDrift.map(r => [
      `\`--${r.oldName}\``,
      `\`--${r.newName}\``,
      `\`${r.values}\``
    ])
  )

  p(`## 2. Code-only color tokens (${codeOnlyColor.length})`)
  p()
  p(
    'Defined in code with no name match in the Figma export. Where a Figma token has the identical light+dark values, it is listed as a probable rename.'
  )
  p()
  table(
    ['Code variable', 'Value', 'Probable Figma rename'],
    codeOnlyColor.map(r => [
      `\`--${r.name}\``,
      `\`${r.values}\``,
      r.renameSuggestion ? `\`--${r.renameSuggestion}\`` : ''
    ])
  )

  p(`## 3. Figma-only tokens — new, not yet in code (${figmaOnly.length})`)
  p()
  table(
    ['Figma variable', 'Value'],
    figmaOnly.map(r => [`\`--${r.name}\``, `\`${r.values}\``])
  )

  p(`## 4. Matched and equal (${matchedEqual.length})`)
  p()
  p('<details><summary>Expand</summary>')
  p()
  table(
    ['Code variable', 'Figma variable', 'Value'],
    matchedEqual.map(r => [
      `\`--${r.oldName}\``,
      `\`--${r.newName}\``,
      `\`${r.values}\``
    ])
  )
  p('</details>')
  p()

  p('## 5. Primitive palette migration')
  p()
  p(
    `Old primitives whose exact value exists in the new palette (${primitiveMapped.length}):`
  )
  p()
  p('<details><summary>Expand</summary>')
  p()
  table(
    ['Old primitive', 'New primitive(s)', 'Value'],
    primitiveMapped.map(r => [
      `\`--${r.oldName}\``,
      `\`--${r.newName}\``,
      `\`${r.values}\``
    ])
  )
  p('</details>')
  p()
  p(
    `Old primitives with no value match in the new palette — retired colors still referenced by code (${primitiveRetired.length}):`
  )
  p()
  table(
    ['Old primitive', 'Value'],
    primitiveRetired.map(r => [`\`--${r.name}\``, `\`${r.values}\``])
  )
  p(
    `New primitives not present anywhere in the old palette (${primitiveNew.length}):`
  )
  p()
  p('<details><summary>Expand</summary>')
  p()
  table(
    ['New primitive', 'Value'],
    primitiveNew.map(([name, hex]) => [`\`--${name}\``, `\`${hex}\``])
  )
  p('</details>')
  p()

  p(
    `## 6. Non-color code tokens, out of scope for the color export (${codeOnlyOther.length})`
  )
  p()
  p('<details><summary>Expand</summary>')
  p()
  for (const entry of codeOnlyOther) p(`- \`${entry}\``)
  p()
  p('</details>')
  p()

  const contrast = auditContrast(figma.semantic)
  const contrastRow = (r: ContrastRow) => [
    `\`${r.pair}\``,
    r.where,
    r.mode,
    `\`${r.fg}\` on \`${r.bg}\``,
    `${r.ratio.toFixed(2)}:1`,
    r.verdict
  ]
  p(`## 7. Contrast audit — Figma values (${contrast.flagged.length} below AA)`)
  p()
  p(
    'Known foreground/background pairings checked per mode against WCAG. Our smallest type (10–12px) counts as normal text: **AA needs 4.5:1**; 3:1 only covers ≥24px text. Pairs below 4.5:1:'
  )
  p()
  table(
    ['Pair', 'Used for', 'Mode', 'Colors', 'Ratio', 'Verdict'],
    contrast.flagged.map(contrastRow)
  )
  p(`Passing pairs (${contrast.passed.length}):`)
  p()
  p('<details><summary>Expand</summary>')
  p()
  table(
    ['Pair', 'Used for', 'Mode', 'Colors', 'Ratio', 'Verdict'],
    contrast.passed.map(contrastRow)
  )
  p('</details>')
  p()
  p(
    `Exempt by team policy — disabled controls and placeholders (WCAG inactive-component exception); measured for reference only (${contrast.exempt.length}):`
  )
  p()
  p('<details><summary>Expand</summary>')
  p()
  table(
    ['Pair', 'Used for', 'Mode', 'Colors', 'Ratio', 'Verdict'],
    contrast.exempt.map(contrastRow)
  )
  p('</details>')
  p()
  if (contrast.skipped.length > 0) {
    p('<details><summary>Skipped pairs</summary>')
    p()
    for (const s of [...new Set(contrast.skipped)]) p(`- ${s}`)
    p()
    p('</details>')
    p()
  }

  if (warnings.length > 0) {
    const unique = [...new Set(warnings)]
    p(`## Warnings (${unique.length})`)
    p()
    for (const w of unique) p(`- ${w}`)
    p()
  }

  mkdirSync(reportDir, { recursive: true })
  const outPath = path.join(reportDir, 'token-diff.md')
  writeFileSync(outPath, `${lines.join('\n')}\n`)
  console.log(`Report written to ${path.relative(packageRoot, outPath)}`)
  console.log(
    `drift=${matchedDrift.length} code-only=${codeOnlyColor.length} figma-only=${figmaOnly.length} equal=${matchedEqual.length} contrast-flagged=${contrast.flagged.length} warnings=${new Set(warnings).size}`
  )
}

run()
