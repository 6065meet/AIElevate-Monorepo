/**
 * Formats a testid-key string by replacing tokens with provided values.
 * Tokens in the format string should use {tokenName} syntax.
 *
 * @param format - The format string containing tokens like 'my-testid-key-{userId}-{index}'
 * @param tokens - An object containing token names and their replacement values
 * @returns The formatted testid-key string with all tokens replaced
 *
 * @example
 * ```ts
 * formatTestIdKey('user-row-{userId}-{index}', { userId: '123', index: '0' })
 * // Returns: 'user-row-123-0'
 * ```
 */
export function formatTestIdKey(
  format: string,
  tokens: Record<string, string | number>
): string {
  let result = format

  for (const [key, value] of Object.entries(tokens)) {
    result = result.replace(`{${key}}`, String(value))
  }

  return result
}
