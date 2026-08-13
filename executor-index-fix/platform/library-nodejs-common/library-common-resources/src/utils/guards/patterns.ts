// IP address regex patterns - defined at module scope for better performance
// IPv4 pattern - validates each octet is 0-255 (no leading zeros except for single 0)
const ipv4Pattern =
  /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/

// Domain regex pattern - must have at least one period and valid domain characters, or be localhost
// Excludes strings that look like IP addresses (sequences of numbers separated by dots)
const domainPattern =
  /^(localhost|(?:[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]|(?=.*[a-z])(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9][a-z0-9-]{0,61}[a-z0-9])$/i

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
 * Type guard to check if a value is a valid host (domain, IPv4, or IPv6),
 * optionally with a port number
 *
 * Supported formats:
 * - Domain: example.com, example.com:8080
 * - IPv4: 192.168.1.1, 192.168.1.1:8080
 * - IPv6: fe80::1, [fe80::1]:8080
 *
 * Note: IPv6 addresses with ports must use bracket notation: [IPv6]:port
 */
export function isValidHost(value: unknown): value is string {
  if (typeof value !== 'string') return false

  // Check for IPv6 with port format first: [ipv6]:port
  // Example: [2001:db8:85a3:8d3:1319:8a2e:370:7348]:443
  const ipv6WithPortMatch = value.match(/^\[(.+)\]:(\d+)$/)

  if (ipv6WithPortMatch) {
    const [, ipv6, portPart] = ipv6WithPortMatch
    const port = parseInt(portPart, 10)

    // Validate port range
    if (port < 1 || port > 65535) {
      return false
    }

    return isIPv6(ipv6)
  }

  // Try to validate as standalone IPv6 first (before checking for port)
  // IPv6 addresses contain multiple colons
  const potentialIPv6 = value as string
  if (isIPv6(potentialIPv6)) {
    return true
  }

  // Check for IPv4 or domain with port: host:port
  // This should only match if there's exactly one colon (to avoid matching IPv6)
  const hostWithPortMatch = value.match(/^([^:]+):(\d+)$/)

  if (hostWithPortMatch) {
    const [, hostPart, portPart] = hostWithPortMatch
    const port = parseInt(portPart, 10)

    // Validate port range
    if (port < 1 || port > 65535) {
      return false
    }

    // For IPv4 or domain with port
    return isDomain(hostPart) || isIPv4(hostPart)
  }

  // No port - just validate the host (domain or IPv4)
  return isDomain(value) || isIPv4(value)
}
