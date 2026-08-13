type LightThemeOptions<T extends string> = {
  defaultVariant: T
  lightVariants: readonly T[]
}

export type SemanticTone = 'success' | 'error' | 'positive' | 'negative'
export type SemanticToneIntensity = 'light' | 'extra-light'
export type SemanticToneSurfaceStyle = 'filled' | 'outline'

const SEMANTIC_TONE_SURFACE_CLASSES: Record<
  SemanticTone,
  Record<SemanticToneIntensity, string>
> = {
  success: {
    light:
      'border-[var(--tokens-success-light)] bg-[var(--tokens-success-light)]',
    'extra-light':
      'border-[var(--tokens-success-extra-light)] bg-[var(--tokens-success-extra-light)]'
  },
  positive: {
    light:
      'border-[var(--tokens-success-light)] bg-[var(--tokens-success-light)]',
    'extra-light':
      'border-[var(--tokens-success-extra-light)] bg-[var(--tokens-success-extra-light)]'
  },
  error: {
    light: 'border-[var(--tokens-error-light)] bg-[var(--tokens-error-light)]',
    'extra-light':
      'border-[var(--tokens-error-extra-light)] bg-[var(--tokens-error-extra-light)]'
  },
  negative: {
    light: 'border-[var(--tokens-error-light)] bg-[var(--tokens-error-light)]',
    'extra-light':
      'border-[var(--tokens-error-extra-light)] bg-[var(--tokens-error-extra-light)]'
  }
}

/**
 * "outline" surfaces pair a visibly-darker border with a lighter fill, unlike
 * "filled" surfaces where the border and background share the same token
 * (making the border blend into the fill). StyledIcon's outline variant gets
 * the same distinct-border effect from the semantic `{family}/border` tokens
 * (AI-14900 Figma bindings); these surfaces still use the legacy vars, like
 * the rest of this file — migrate together when Card moves to the new tokens.
 */
const SEMANTIC_TONE_OUTLINE_SURFACE_CLASSES: Record<SemanticTone, string> = {
  success:
    'border-[var(--tokens-success-light)] bg-[var(--tokens-success-extra-light)]',
  positive:
    'border-[var(--tokens-success-light)] bg-[var(--tokens-success-extra-light)]',
  error:
    'border-[var(--tokens-error-light)] bg-[var(--tokens-error-extra-light)]',
  negative:
    'border-[var(--tokens-error-light)] bg-[var(--tokens-error-extra-light)]'
}

const SEMANTIC_TONE_BACKGROUND_CLASSES: Record<
  SemanticTone,
  Record<SemanticToneIntensity, string>
> = {
  success: {
    light: 'bg-[var(--tokens-success-light)]',
    'extra-light': 'bg-[var(--tokens-success-extra-light)]'
  },
  positive: {
    light: 'bg-[var(--tokens-success-light)]',
    'extra-light': 'bg-[var(--tokens-success-extra-light)]'
  },
  error: {
    light: 'bg-[var(--tokens-error-light)]',
    'extra-light': 'bg-[var(--tokens-error-extra-light)]'
  },
  negative: {
    light: 'bg-[var(--tokens-error-light)]',
    'extra-light': 'bg-[var(--tokens-error-extra-light)]'
  }
}

const SEMANTIC_TONE_HOVER_CLASSES: Record<
  SemanticTone,
  Record<SemanticToneIntensity, string>
> = {
  success: {
    light:
      'hover:bg-[var(--tokens-success-light)] dark:hover:bg-[var(--tokens-chart-green-fill-middle)]',
    'extra-light':
      'hover:bg-[var(--tokens-success-extra-light)] dark:hover:bg-[var(--tokens-chart-green-fill-middle)]'
  },
  positive: {
    light:
      'hover:bg-[var(--tokens-success-light)] dark:hover:bg-[var(--tokens-chart-green-fill-middle)]',
    'extra-light':
      'hover:bg-[var(--tokens-success-extra-light)] dark:hover:bg-[var(--tokens-chart-green-fill-middle)]'
  },
  error: {
    light:
      'hover:bg-[var(--tokens-error-light)] dark:hover:bg-[var(--tokens-chart-red-fill-middle)]',
    'extra-light':
      'hover:bg-[var(--tokens-error-extra-light)] dark:hover:bg-[var(--tokens-chart-red-fill-middle)]'
  },
  negative: {
    light:
      'hover:bg-[var(--tokens-error-light)] dark:hover:bg-[var(--tokens-chart-red-fill-middle)]',
    'extra-light':
      'hover:bg-[var(--tokens-error-extra-light)] dark:hover:bg-[var(--tokens-chart-red-fill-middle)]'
  }
}

const SEMANTIC_TONE_HOVER_BORDER_CLASSES: Record<
  SemanticTone,
  Record<SemanticToneIntensity, string>
> = {
  success: {
    light:
      'hover:border-[var(--tokens-success-light)] dark:hover:border-[var(--tokens-chart-green-fill-middle)]',
    'extra-light':
      'hover:border-[var(--tokens-success-extra-light)] dark:hover:border-[var(--tokens-chart-green-fill-middle)]'
  },
  positive: {
    light:
      'hover:border-[var(--tokens-success-light)] dark:hover:border-[var(--tokens-chart-green-fill-middle)]',
    'extra-light':
      'hover:border-[var(--tokens-success-extra-light)] dark:hover:border-[var(--tokens-chart-green-fill-middle)]'
  },
  error: {
    light:
      'hover:border-[var(--tokens-error-light)] dark:hover:border-[var(--tokens-chart-red-fill-middle)]',
    'extra-light':
      'hover:border-[var(--tokens-error-extra-light)] dark:hover:border-[var(--tokens-chart-red-fill-middle)]'
  },
  negative: {
    light:
      'hover:border-[var(--tokens-error-light)] dark:hover:border-[var(--tokens-chart-red-fill-middle)]',
    'extra-light':
      'hover:border-[var(--tokens-error-extra-light)] dark:hover:border-[var(--tokens-chart-red-fill-middle)]'
  }
}

/**
 * Resolves whether a component should force light token scheme via `data-theme="light"`.
 */
export function getLightThemeDataTheme<T extends string>(
  variant: T | null | undefined,
  options: LightThemeOptions<T>
): 'light' | undefined {
  const resolvedVariant = variant ?? options.defaultVariant

  return options.lightVariants.includes(resolvedVariant) ? 'light' : undefined
}

/**
 * Returns semantic surface classes for success/error-style tones. Pass
 * `style: 'outline'` for a visibly-bordered, low-emphasis treatment instead
 * of the default `'filled'` treatment (border matches the fill).
 */
export function getSemanticToneSurfaceClasses(
  tone: SemanticTone,
  intensity: SemanticToneIntensity = 'light',
  style: SemanticToneSurfaceStyle = 'filled'
): string {
  return style === 'outline'
    ? SEMANTIC_TONE_OUTLINE_SURFACE_CLASSES[tone]
    : SEMANTIC_TONE_SURFACE_CLASSES[tone][intensity]
}

/**
 * Returns semantic background classes without overriding border styling.
 */
export function getSemanticToneBackgroundClasses(
  tone: SemanticTone,
  intensity: SemanticToneIntensity = 'light'
): string {
  return SEMANTIC_TONE_BACKGROUND_CLASSES[tone][intensity]
}

/**
 * Returns semantic hover background classes for success/error-style tones.
 */
export function getSemanticToneHoverClasses(
  tone: SemanticTone,
  intensity: SemanticToneIntensity = 'light'
): string {
  return SEMANTIC_TONE_HOVER_CLASSES[tone][intensity]
}

/**
 * Returns semantic hover border classes for success/error-style tones.
 */
export function getSemanticToneHoverBorderClasses(
  tone: SemanticTone,
  intensity: SemanticToneIntensity = 'light'
): string {
  return SEMANTIC_TONE_HOVER_BORDER_CLASSES[tone][intensity]
}
