/**
 * Normalizes localhost variants to IPv4 loopback.
 */
export function normalizeClientIp(ip: string | undefined): string {
  const clientIp = ip || ''

  if (clientIp === '::1' || clientIp === '::ffff:127.0.0.1') {
    return '127.0.0.1'
  }

  return clientIp
}
