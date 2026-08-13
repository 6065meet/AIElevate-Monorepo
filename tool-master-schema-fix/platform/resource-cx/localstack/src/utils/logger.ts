function _supportsColor() {
  return Boolean(process.stdout.isTTY && !process.env.NO_COLOR)
}

function _colorize(colorCode: string, message: string) {
  if (!_supportsColor()) return message
  const reset = '\u001b[0m'
  return `${colorCode}${message}${reset}`
}

const logger = {
  log: (...args: unknown[]) => console.log(...args),
  info: (...args: unknown[]) => console.info(...args),
  warn: (...args: unknown[]) => console.warn(...args),
  debug: (...args: unknown[]) => {
    const message = args.map(arg => String(arg)).join(' ')
    console.debug(_colorize('\u001b[2m', message))
  },
  error: (...args: unknown[]) => {
    const message = args.map(arg => String(arg)).join(' ')
    console.error(_colorize('\u001b[31m', message))
  }
}

export { logger }

/**
 * Logs a configuration object with stable ordering and secret obfuscation.
 */
export function logConfiguration(configuration: Record<string, unknown>) {
  const entries = Object.entries(configuration).sort(([leftKey], [rightKey]) =>
    leftKey.localeCompare(rightKey)
  )

  const keyWidth = entries.reduce((max, [key]) => Math.max(max, key.length), 0)

  logger.info('\nResolved configuration:')

  for (const [key, value] of entries) {
    const normalizedValue = value === undefined ? '' : String(value)
    const displayValue = _isSensitiveKey(key)
      ? _obfuscateValue(normalizedValue)
      : normalizedValue

    logger.info(`  ${key.padEnd(keyWidth)} : ${displayValue}`)
  }
}

/**
 * Returns true when a configuration key likely contains sensitive data.
 */
function _isSensitiveKey(key: string): boolean {
  const normalizedKey = key.toLowerCase()
  return ['secret', 'key', 'token', 'password'].some(word =>
    normalizedKey.includes(word)
  )
}

/**
 * Obfuscates a value while keeping a small prefix and suffix visible.
 */
function _obfuscateValue(value: string, visibleChars = 4): string {
  if (!value) return value

  if (value.length <= visibleChars * 2) {
    return '*'.repeat(value.length)
  }

  const prefix = value.slice(0, visibleChars)
  const suffix = value.slice(-visibleChars)
  const hidden = '*'.repeat(value.length - visibleChars * 2)
  return `${prefix}${hidden}${suffix}`
}
