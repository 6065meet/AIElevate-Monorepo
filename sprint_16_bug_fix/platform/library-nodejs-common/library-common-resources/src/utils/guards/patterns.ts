// IP address regex patterns - defined at module scope for better performance
// IPv4 pattern - validates each octet is 0-255 (no leading zeros except for single 0)
const ipv4Pattern =
  /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/

// Domain regex pattern - must have at least one period and valid domain characters, or be localhost
// Excludes strings that look like IP addresses (sequences of numbers separated by dots)
const domainPattern =
  /^(localhost|(?:[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]|(?=.*[a-z])(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9][a-z0-9-]{0,61}[a-z0-9])$/i

// Email validation regex pattern
// RFC 5322 compliant email validation with support for numeric TLDs (minimum 2 characters)
// TLD must be at least 2 characters long per ICANN requirements
const emailPattern =
  /^((?:[A-Za-z0-9!#$%&'*+\-/=?^_`{|}~]|(?<=^|\.)"|"(?=$|\.|@)|(?<=".*)[ .](?=.*")|(?<!\.)\.){1,64})(@)((?:[A-Za-z0-9.-])*(?:[A-Za-z0-9])\.(?:[A-Za-z0-9]){2,})$/

// Maximum length for a domain label per RFC 1035
const MAX_DOMAIN_LABEL_LENGTH = 63

/**
 * Type guard to check if a value is a valid IPv4 address
 */
export function isIPv4(value: unknown): value is string {
  return typeof value === 'string' && ipv4Pattern.test(value)
}

/**
 * Type guard to check if a value is a valid IPv6 address
 * Excludes RFC 3849 documentation prefix (2001:db8:) and loopback (::1)
 */
export function isIPv6(value: unknown): value is string {
  if (typeof value !== 'string') return false
  if (value === '::1') return false // explicitly exclude loopback
  if (/^2001:0?db8:/i.test(value)) return false // exclude documentation prefix
  // Must have at least two colons (IPv6 always has at least 2)
  if ((value.match(/:/g) || []).length < 2) return false
  // Use a robust IPv6 regex (compressed, full, mixed forms)
  // Source: https://stackoverflow.com/a/17871737/65387
  return /^(([0-9A-Fa-f]{1,4}:){7}([0-9A-Fa-f]{1,4}|:)|([0-9A-Fa-f]{1,4}:){1,7}:|([0-9A-Fa-f]{1,4}:){1,6}:[0-9A-Fa-f]{1,4}|([0-9A-Fa-f]{1,4}:){1,5}(:[0-9A-Fa-f]{1,4}){1,2}|([0-9A-Fa-f]{1,4}:){1,4}(:[0-9A-Fa-f]{1,4}){1,3}|([0-9A-Fa-f]{1,4}:){1,3}(:[0-9A-Fa-f]{1,4}){1,4}|([0-9A-Fa-f]{1,4}:){1,2}(:[0-9A-Fa-f]{1,4}){1,5}|[0-9A-Fa-f]{1,4}:((:[0-9A-Fa-f]{1,4}){1,6})|:((:[0-9A-Fa-f]{1,4}){1,7}|:))$/.test(
    value
  )
}

/**
 * Type guard to check if a value is a valid IP address (IPv4 or IPv6)
 */
export function isIPAddress(value: unknown): value is string {
  return isIPv4(value) || isIPv6(value)
}

/**
 * Type guard to check if a value is a valid domain name
 * Accepts localhost and standard domain formats
 */
export function isDomain(value: unknown): value is string {
  if (typeof value !== 'string') return false
  // Split by dot, filter out empty labels (from leading/trailing/multiple dots)
  const labels = value.split('.').filter(Boolean)
  // Perform label length validation before pattern validation for performance:
  // this quickly rejects domains with overly long labels before running the more expensive regex
  if (labels.some(label => label.length > MAX_DOMAIN_LABEL_LENGTH)) return false
  if (!domainPattern.test(value)) return false
  return true
}

/**
 * Type guard to check if a value is a valid email address
 * Combines RFC 5322 regex validation with additional checks for dot placement and length limits
 * Allows numeric TLDs (e.g., example@domain.123) but enforces minimum 2-character TLD length per ICANN requirements
 */
export function isEmail(email: unknown): email is string {
  if (!email || typeof email !== 'string') return false

  const trimmedEmail = email.trim()
  if (!trimmedEmail) return false

  // Email must not exceed 254 characters in total (RFC 5321/5322)
  const MAX_EMAIL_LENGTH = 254
  if (trimmedEmail.length > MAX_EMAIL_LENGTH) return false

  // First check if it passes the basic regex pattern
  if (!emailPattern.test(trimmedEmail)) return false

  // Additional validation for dot placement (RFC 5322 compliance)
  const atIndex = trimmedEmail.indexOf('@')
  const localPart = trimmedEmail.slice(0, atIndex)
  const domainPart = trimmedEmail.slice(atIndex + 1)

  // Local part cannot start or end with dots
  if (localPart.startsWith('.') || localPart.endsWith('.')) return false

  // Domain part cannot start or end with dots
  if (domainPart.startsWith('.') || domainPart.endsWith('.')) return false

  // Additional validation for consecutive dots in local and domain parts
  if (localPart.includes('..')) return false
  if (domainPart.includes('..')) return false

  // Validate TLD requirements (minimum 2 characters, can include letters, digits, and hyphens)
  const domainLabels = domainPart.split('.')
  const tld = domainLabels[domainLabels.length - 1]

  // TLD must be at least 2 characters long per ICANN requirements
  if (tld.length < 2) return false

  // TLD can only contain letters, digits, and hyphens (though hyphens are rare)
  if (!/^[A-Za-z0-9-]+$/.test(tld)) return false

  return true
}
