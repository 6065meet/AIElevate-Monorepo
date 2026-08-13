import { ensureArray } from '@/library-common-resources/utils/guards/ensureArray'

/**
 * Converts a hyphenated string to camelCase.
 * Example: 'hyphenated-string' -> 'hyphenatedString'
 */
export const hyphenatedToCamelCase = (str: string) => {
  return str.replace(/-([a-z])/g, g => g[1].toUpperCase())
}

/**
 * Flag texts as placeholders by appending asterisks.
 * Use this function to track usage of placeholders across the app.
 */
export function asPlaceHolder(texts: string | string[]) {
  return `${ensureArray(texts).join(' ')}***`
}

/**
 * Converts any error string into a sanitized key token suitable for translation files.
 * This function transforms error messages into valid i18n keys by:
 * - Replacing non-alphanumeric characters with underscores
 * - Converting to lowercase
 * - Removing multiple consecutive underscores
 * - Trimming leading and trailing underscores
 *
 * @param errorString - The error message string to convert
 * @returns A sanitized string suitable as a translation key
 *
 * @example
 * convertErrorToTranslationKey("IP address blocked!") // returns "ip_address_blocked"
 * convertErrorToTranslationKey("User not found.") // returns "user_not_found"
 */
/**
 * Type utility that converts a string literal type into a sanitized translation key type.
 * Follows the same transformation logic as convertErrorToTranslationKey:
 * - Replaces non-alphanumeric characters with underscores
 * - Converts to lowercase
 * - Removes multiple consecutive underscores
 * - Trims leading and trailing underscores
 */
type ConvertErrorToTranslationKey<T extends string> = T extends ''
  ? '__empty'
  : Lowercase<
      // Remove leading and trailing underscores
      Trim<
        // Remove multiple consecutive underscores
        ReplaceAll<
          // Replace non-alphanumeric with underscores
          ReplaceAll<T, ' ', '_'>,
          '__',
          '_'
        >,
        '_'
      >
    >

// Helper utility types
type ReplaceAll<
  S extends string,
  From extends string,
  To extends string
> = S extends `${infer Before}${From}${infer After}`
  ? `${Before}${To}${ReplaceAll<After, From, To>}`
  : S

type Trim<
  S extends string,
  Char extends string = ' '
> = S extends `${Char}${infer Rest}`
  ? Trim<Rest, Char>
  : S extends `${infer Rest}${Char}`
    ? Trim<Rest, Char>
    : S

export function convertErrorToTranslationKey<T extends string>(
  errorString: T
): ConvertErrorToTranslationKey<T>
export function convertErrorToTranslationKey(errorString: string): string
export function convertErrorToTranslationKey(errorString: string): string {
  if (!errorString || typeof errorString !== 'string') {
    return '__empty'
  }

  // Replace all non-alphanumeric characters with underscores
  let sanitizedKey = errorString.trim().replace(/[^a-zA-Z0-9]/g, '_')

  // Remove multiple consecutive underscores
  sanitizedKey = sanitizedKey.replace(/__+/g, '_')

  // Convert to lowercase
  sanitizedKey = sanitizedKey.toLowerCase()

  // Remove leading and trailing underscores
  sanitizedKey = sanitizedKey.replace(/^_+|_+$/g, '')

  return sanitizedKey
}
