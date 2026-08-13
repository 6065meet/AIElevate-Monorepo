/**
 * Masks an email to avoid exposing full admin identity in UI.
 */
export function maskEmail(email: string): string {
  const [localPart = '', domainPart = ''] = email.split('@')

  if (!localPart || !domainPart) {
    return '***'
  }

  const [domainName = '', ...domainSuffixParts] = domainPart.split('.')
  const domainSuffix = domainSuffixParts.join('.')

  const visibleLocal = localPart.slice(0, Math.min(4, localPart.length))
  const hiddenLocal = '*'.repeat(
    Math.max(localPart.length - visibleLocal.length, 2)
  )

  const visibleDomain = domainName.slice(0, Math.min(3, domainName.length))
  const hiddenDomain = '*'.repeat(
    Math.max(domainName.length - visibleDomain.length, 2)
  )

  const suffix = domainSuffix ? `.${domainSuffix}` : ''

  return `${visibleLocal}${hiddenLocal}@${visibleDomain}${hiddenDomain}${suffix}`
}
