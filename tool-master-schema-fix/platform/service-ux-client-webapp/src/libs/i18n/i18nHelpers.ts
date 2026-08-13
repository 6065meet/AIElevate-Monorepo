import type i18n from 'i18next'
import { DateTime } from 'luxon'
import type { Optional } from '@/library-common-resources/types/helpers'
import { ensureValue } from '@/library-common-resources/utils/guards'
import { isDefined } from '@/library-common-resources/utils/predicates'
import type {
  InterpolationsFor,
  PluralInterpolationsFor,
  PluralTranslationKey,
  TranslationKey,
  TranslationKeysWithInterpolations,
  TranslationKeysWithoutInterpolations,
  TranslationTokens,
  UnknownInterpolations,
  UnsafeTranslationKey
} from '@/src/libs/i18n/types'

export type I18next = typeof i18n
export type I18nHelpers = ReturnType<typeof i18nHelpers>
export type I18nFormatters = ReturnType<typeof i18nFormatters>

/**
 * Returns whether i18n finished loading and has actual translation data.
 */
export function hasLoadedTranslations(i18next: I18next): boolean {
  const translationData = i18next.store?.data?.[i18next.language]?.translation

  return !!(
    i18next.isInitialized &&
    translationData &&
    Object.keys(translationData).length > 0
  )
}

/**
 * Validates translation readiness before rendering i18n-dependent UI.
 */
export function ensureTranslationsReady(
  i18next: I18next,
  onTranslationsMissing: (error: Error) => void
): boolean {
  if (hasLoadedTranslations(i18next)) {
    return true
  }

  onTranslationsMissing(new Error('Translations failed to load'))
  return false
}

/**
 * Return helper functions around the i18n instance.
 */
export function i18nHelpers(i18next: I18next) {
  /**
   * Ensure the returned value is always a string.
   */
  function ensureString<TValue extends string>(value: TValue): string {
    // handles null/undefined
    if (value == null) return ''
    // any other unexpected type
    if (typeof value !== 'string') return ''

    return String(value)
  }

  /**
   * Ensure all interpolation values are defined (not null/undefined/NaN),
   */
  function normalizeInterpolations(
    interpolations?: UnknownInterpolations
  ): Optional<UnknownInterpolations> {
    if (!interpolations) return undefined
    return Object.fromEntries(
      Object.entries(interpolations).map(([k, v]) => [
        k,
        isDefined(v) && !(typeof v === 'number' && Number.isNaN(v)) ? v : ''
      ])
    )
  }

  function t<K extends TranslationKeysWithoutInterpolations>(key: K): string
  function t<K extends TranslationKeysWithInterpolations>(
    key: K,
    interpolations: InterpolationsFor<K>
  ): string

  /**
   * Translate function that only accepts known keys and required interpolation variables.
   */
  function t<K extends TranslationKey>(
    key: K,
    interpolations?: InterpolationsFor<K>
  ): string {
    return ensureString(i18next.t(key, normalizeInterpolations(interpolations)))
  }

  /**
   * Translate function that accepts any key and any interpolation variables.
   * @warning Should be avoided where possible in favor of `t`.
   */
  function tUnsafe(
    key: UnsafeTranslationKey,
    interpolations?: TranslationTokens
  ): string
  /**
   * Translate function that accepts any key with a fallback default value.
   * The default is returned when no translation exists for the key, mirroring i18next's
   * native `t(key, defaultValue)` signature without requiring a key-equality heuristic.
   * @warning Should be avoided where possible in favor of `t`.
   */
  function tUnsafe(key: UnsafeTranslationKey, defaultValue: string): string
  function tUnsafe(
    key: UnsafeTranslationKey,
    interpolationsOrDefault?: TranslationTokens | string
  ): string {
    if (typeof interpolationsOrDefault === 'string') {
      return ensureString(
        i18next.t(key, { defaultValue: interpolationsOrDefault })
      )
    }
    return ensureString(
      i18next.t(key, normalizeInterpolations(interpolationsOrDefault))
    )
  }

  /**
   * Translate function for plural forms. Takes a base key (without plural suffix)
   * and uses i18next's built-in pluralization to automatically select the correct variant
   * based on the count parameter. Validates that all required interpolations are provided.
   *
   * Falls back to using the `_other` key if the exact plural form key is not found.
   */
  function tPlural<K extends PluralTranslationKey>(
    baseKey: K,
    interpolations: PluralInterpolationsFor<K>
  ): string {
    // Assertion required: PluralInterpolationsFor<K> is an unresolved generic
    // intersection without an index signature, so TypeScript cannot prove it
    // assignable to Record<string, unknown> even though every concrete
    // interpolation object is a plain string-keyed record.
    const normalizedInterpolations = normalizeInterpolations(
      interpolations as Record<string, unknown>
    )

    // i18next automatically handles plural selection based on count
    // It will look for keys like: baseKey_zero, baseKey_one, baseKey_other, etc.
    // and select the appropriate one based on the count value and language rules
    const value = ensureString(i18next.t(baseKey, normalizedInterpolations))
    const isFound = value !== baseKey

    if (isFound) return value

    // If not found, try the `_other` variant
    const isOtherKey = `${baseKey}_other`

    if (i18next.exists(isOtherKey)) {
      return i18next.t(isOtherKey, normalizedInterpolations)
    }

    return baseKey
  }

  return {
    exists: i18next.exists.bind(i18next),
    t,
    tUnsafe,
    tPlural,
    ensureTranslationKey
  }
}

/**
 * Formatters for common data types used in translations.
 */
export function i18nFormatters(i18next: I18next) {
  const lng = i18next.language

  const formatters = {
    /**
     * Date transformations.
     */

    DATE_HUGE: (value: Date) => {
      return DateTime.fromJSDate(value)
        .setLocale(lng || i18next.language)
        .toLocaleString(DateTime.DATE_HUGE)
    },
    DATE_SHORT: (value: Date) => {
      return DateTime.fromJSDate(value)
        .setLocale(lng || i18next.language)
        .toLocaleString(DateTime.DATE_SHORT)
    },
    DATE_MEDIUM: (value: Date) => {
      return DateTime.fromJSDate(value)
        .setLocale(lng || i18next.language)
        .toLocaleString({ day: 'numeric', month: 'short', year: 'numeric' })
    },
    DATE_MEDIUM_NO_YEAR: (value: Date) => {
      return DateTime.fromJSDate(value)
        .setLocale(lng || i18next.language)
        .toLocaleString({ day: 'numeric', month: 'short' })
    },
    DATE_MONTH_SHORT_AND_YEAR: (value: Date) => {
      return DateTime.fromJSDate(value)
        .setLocale(lng || i18next.language)
        .toLocaleString({ month: 'short', year: 'numeric' })
    },
    DATE_MONTH_SHORT_AND_2_DIGIT_YEAR: (value: Date) => {
      return DateTime.fromJSDate(value)
        .setLocale(lng || i18next.language)
        .toLocaleString({ month: 'short', year: '2-digit' })
    },
    DATE_MONTH_SHORT_ONLY: (value: Date) => {
      return DateTime.fromJSDate(value)
        .setLocale(lng || i18next.language)
        .toLocaleString({ month: 'short' })
    },
    DATE_NUMERIC: (value: Date) => {
      return DateTime.fromJSDate(value)
        .setLocale(lng || i18next.language)
        .toLocaleString({ day: 'numeric', month: 'numeric', year: 'numeric' })
    },
    DATE_NUMERIC_2_DIGIT_YEAR: (value: Date) => {
      return DateTime.fromJSDate(value)
        .setLocale(lng || i18next.language)
        .toLocaleString({ day: '2-digit', month: '2-digit', year: '2-digit' })
    },
    DATE_FULL: (value: Date) => {
      return DateTime.fromJSDate(value)
        .setLocale(lng || i18next.language)
        .toLocaleString(DateTime.DATE_FULL)
    },
    DATE_YEAR: (value: Date) => {
      return DateTime.fromJSDate(value)
        .setLocale(lng || i18next.language)
        .toLocaleString({ year: 'numeric' })
    },
    DATE_MONTH_AND_YEAR: (value: Date) => {
      return DateTime.fromJSDate(value)
        .setLocale(lng || i18next.language)
        .toLocaleString({ month: 'long', year: 'numeric' })
    },
    DATE_DAY_OF_MONTH: (value: Date) => {
      return DateTime.fromJSDate(value)
        .setLocale(lng || i18next.language)
        .toLocaleString({ day: '2-digit' })
    },
    DATE_MONTH_AND_DAY_NUMERIC: (value: Date) => {
      return DateTime.fromJSDate(value)
        .setLocale(lng || i18next.language)
        .toLocaleString({ day: '2-digit', month: '2-digit' })
    },
    DATETIME_SHORT: (value: Date) => {
      return DateTime.fromJSDate(value)
        .setLocale(lng || i18next.language)
        .toLocaleString(DateTime.DATETIME_SHORT)
    },
    TIME_24_SIMPLE: (value: Date) => {
      return DateTime.fromJSDate(value)
        .setLocale(lng || i18next.language)
        .toLocaleString({
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23'
        })
    },
    relative: (value: Date) => {
      return (
        DateTime.fromJSDate(value)
          .setLocale(lng || i18next.language)
          .toRelative() || ''
      )
    },

    /**
     * String transformations.
     */

    uppercase: (value: string) => {
      if (!value) return ''
      return String(value).toUpperCase()
    },
    lowercase: (value: string) => {
      if (!value) return ''
      return String(value).toLowerCase()
    },
    capitalize: (value: string) => {
      if (!value) return ''
      const strValue = String(value)
      if (!strValue.length) return ''
      return strValue.charAt(0).toUpperCase() + strValue.slice(1).toLowerCase()
    }
  }

  /**
   * Register into i18next.
   */

  Object.entries(formatters).forEach(([name, func]) => {
    i18next.services.formatter?.add(name, func)
  })

  return formatters
}

/**
 * Verify the value is a valid translation key.
 */
export function ensureTranslationKey<T extends TranslationKey>(value: T): T {
  return ensureValue<T>(value)
}
