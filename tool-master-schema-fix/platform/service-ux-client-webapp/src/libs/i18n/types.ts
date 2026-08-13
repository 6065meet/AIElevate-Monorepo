/** biome-ignore-all lint/suspicious/noExplicitAny: This file contains low-level generic type utilities that legitimately require 'any' for distributive conditional types and type inference patterns */
import type { translationInterpolations } from '@/src/translations/translationInterpolations'

/**
 * Type-safe mapping of translation keys to their required interpolation variables.
 * Derived from the translationInterpolations configuration object.
 */
export type TranslationInterpolations = typeof translationInterpolations

/**
 * Extracts the union of all required placeholder names for a given translation key or union of keys.
 * Used internally to determine which interpolation variables are needed.
 */
export type RequiredInterpNames<K extends TranslationKey> = K extends any
  ? TranslationInterpolations[K][number]
  : never

/**
 * Utility type that converts a union of types into their intersection.
 * This enables combining multiple interpolation requirements into a single type.
 */
export type UnionToIntersection<U> = (
  U extends any
    ? (x: U) => any
    : never
) extends (x: infer I) => any
  ? I
  : never

/**
 * For translation keys that might be unions, this type requires ALL placeholders
 * needed by any member of the union. Additional properties are allowed.
 * Useful when you need to ensure all possible interpolations are provided.
 */
export type AtLeastInterpolations<K extends TranslationKey> =
  UnionToIntersection<InterpolationsFor<K>>

/**
 * Fallback type for interpolation objects when type safety is not required.
 * Allows any string keys with unknown values.
 */
export type UnknownInterpolations = Record<string, unknown>

/**
 * Type for translation token/interpolation values that can be passed to translation functions.
 * Used for route params and other dynamic values that get interpolated into translations.
 * More restrictive than 'any' while still allowing flexibility for common interpolation scenarios.
 */
export type TranslationTokens = Record<
  string,
  string | number | bigint | boolean | Date | null | undefined
>

/**
 * Union type of all valid translation keys derived from the translation interpolations mapping.
 * These are the only keys that should be used with type-safe translation functions.
 */
export type TranslationKey = keyof TranslationInterpolations

/**
 * Extended translation key type that includes both typed keys and arbitrary strings.
 * Use this for functions that need to handle both safe and unsafe translation calls.
 */
export type UnsafeTranslationKey = TranslationKey | string

/**
 * Given a translation key, produces the exact interpolation object type required.
 * Maps each placeholder name to accept string or number values.
 * Returns 'never' if the key requires no interpolations.
 */
export type InterpolationsFor<K extends TranslationKey> =
  TranslationInterpolations[K] extends readonly (infer P extends string)[]
    ? { [Key in P]: string | number | Date }
    : never

/**
 * Filtered type containing only translation keys that require interpolation variables.
 * Use this when you need to differentiate between keys that need placeholders vs. those that don't.
 */
export type TranslationKeysWithInterpolations = {
  [K in TranslationKey]: keyof InterpolationsFor<K> extends never ? never : K
}[TranslationKey]

/**
 * Filtered type containing only translation keys that require no interpolation variables.
 * These keys can be used directly without providing any placeholder values.
 */
export type TranslationKeysWithoutInterpolations = Exclude<
  TranslationKey,
  TranslationKeysWithInterpolations
>

/**
 * Extract base keys that have plural variants (keys that end with _zero, _one, _two, _few, _many, _other, etc.).
 * This type represents the base key without the plural suffix.
 */
export type PluralTranslationBaseKey<
  T extends TranslationKey = TranslationKey
> = T extends `${infer Base}_zero`
  ? Base
  : T extends `${infer Base}_one`
    ? Base
    : T extends `${infer Base}_two`
      ? Base
      : T extends `${infer Base}_few`
        ? Base
        : T extends `${infer Base}_many`
          ? Base
          : T extends `${infer Base}_other`
            ? Base
            : never

/**
 * Union of all base keys that have at least one plural variant.
 */
export type PluralTranslationKey = PluralTranslationBaseKey<TranslationKey>

/**
 * Get all possible plural suffixed keys for a given base key.
 */
type PluralVariantsFor<K extends PluralTranslationKey> =
  | `${K}_zero`
  | `${K}_one`
  | `${K}_two`
  | `${K}_few`
  | `${K}_many`
  | `${K}_other`

/**
 * Filter to only include plural variants that actually exist in TranslationKey.
 */
type ExistingPluralVariantsFor<K extends PluralTranslationKey> =
  PluralVariantsFor<K> & TranslationKey

/**
 * Interpolations required for a plural key, combining all interpolations needed by any existing plural variants
 * plus the required 'count' parameter.
 */
export type PluralInterpolationsFor<K extends PluralTranslationKey> =
  K extends any
    ? AtLeastInterpolations<ExistingPluralVariantsFor<K>> & { count: number }
    : never
