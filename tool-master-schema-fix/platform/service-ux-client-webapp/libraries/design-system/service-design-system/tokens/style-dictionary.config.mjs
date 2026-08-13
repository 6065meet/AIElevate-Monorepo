/**
 * Shared Style Dictionary settings for the Figma token build.
 * Consumed by scripts/build-tokens.mjs — not a standalone SD config file.
 *
 * NOTE: theme/set naming here is a best guess until the real Tokens Studio
 * export lands in tokens/figma/tokens.json. build-tokens.mjs logs the sets
 * and themes it discovers; adjust the maps below to match.
 */

export const TOKENS_JSON = 'tokens/figma/tokens.json'
export const SPLIT_SETS_DIR = 'tokens/.build/sets'
export const OUTPUT_DIR = 'src/tokens/generated/'

/**
 * Maps a Tokens Studio theme name (as discovered in $themes) to the CSS
 * selector its variables should be scoped under. Themes not listed here
 * fall back to a `[data-theme="<name>"]` selector.
 */
export const THEME_SELECTORS = {
  light: ':root, [data-theme="light"]',
  dark: '.dark, [data-theme="dark"]'
}

/**
 * Sizing tokens (typography, measurements, border radius sets) are unitless
 * Figma numbers; the codebase convention is rem (print mode needs it — see
 * tailwind.css) with px only for hairline borders and the "round" radius.
 */
export function sizeValue(token) {
  const n = Number(token.$value ?? token.value)
  const pathStr = (token.path ?? []).join('/')
  if (n >= 999) return `${n}px`
  if (n === 1 && pathStr.includes('border')) return '1px'
  return `${n / 16}rem`
}

/** Style Dictionary platform definition shared by every theme build. */
export function cssPlatform(destination, selector) {
  return {
    css: {
      transformGroup: 'tokens-studio',
      transforms: ['name/kebab', 'ailevate/size-rem'],
      buildPath: OUTPUT_DIR,
      files: [
        {
          destination,
          format: 'css/variables',
          // Drop tokens that can't ship as CSS values yet:
          // - unresolved references (the known-broken {6}/{8} radius tokens)
          //   would emit literal braces — invalid CSS
          // - 'text' tokens (font families/weights): families need shipped
          //   font files and fallback stacks, weights are words ("regular");
          //   both stay on the legacy definitions until fonts are decided
          filter: token => {
            const [g, sub] = token.path ?? []
            if (g === 'font' && (sub === 'family' || sub === 'weight'))
              return false
            return !/\{/.test(String(token.$value ?? token.value))
          },
          options: {
            selector,
            outputReferences: true,
            fileHeader: 'ailevate/generated'
          }
        }
      ]
    }
  }
}
