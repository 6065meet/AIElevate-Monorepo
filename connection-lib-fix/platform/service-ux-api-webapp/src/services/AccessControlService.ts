import ipaddr from 'ipaddr.js'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

/**
 * Service to handle access control based on email domains and IP addresses.
 */
export class AccessControlService extends BaseEnvironment {
  private domainActive = false
  private allowedDomains = new Set<string>()
  private ipActive = false
  private ipEntries: Array<[ipaddr.IPv4 | ipaddr.IPv6, number]> = []

  public async refreshConfig(requestId = 'AccessControlService') {
    try {
      const configFile = await this.environment.dataService.getDocument(
        'security_settings',
        'configuration',
        requestId
      )

      // —— Domains ——
      this.domainActive = configFile.properties.domainSettings.active
      this.allowedDomains = new Set(
        configFile.properties.domainSettings.domains.map(
          (d: { domain: string }) => d.domain.toLowerCase()
        )
      )

      // —— IPs ——
      this.ipActive = configFile.properties.ipSettings.active
      this.ipEntries = configFile.properties.ipSettings.ips.map(
        (i: { ip: { split: (arg0: string) => [any, any] } }) => {
          const [range, bits] = i.ip.split('/')
          const network = ipaddr.parse(range)
          const mask = bits
            ? Number.parseInt(bits, 10)
            : network.kind() === 'ipv6'
              ? 128
              : 32
          return [network, mask] as [ipaddr.IPv4 | ipaddr.IPv6, number]
        }
      )

      this.logger.info({
        message: `[AccessControl] domainIsActive=${this.domainActive} ipIsActive=${this.ipActive}`,
        requestId,
        metadata: {
          domains: Array.from(this.allowedDomains),
          ips: this.ipEntries.map(
            ([network, mask]) => `${network.toNormalizedString()}/${mask}`
          )
        }
      })
    } catch (err) {
      this.logger.error({
        message: 'Failed to refresh access control settings',
        requestId,
        error: err instanceof Error ? err.message : String(err)
      })
    }
  }

  public isEmailDomainAllowed(email: string): boolean {
    if (!this.domainActive) return true
    const parts = email.split('@')
    if (parts.length !== 2) return false
    return this.allowedDomains.has(parts[1].toLowerCase())
  }

  public isIpAllowed(ip: string): boolean {
    if (!this.ipActive) return true

    let addr: ipaddr.IPv4 | ipaddr.IPv6
    try {
      addr = ipaddr.parse(ip)
    } catch {
      return false
    }

    return this.ipEntries.some(([network, mask]) => {
      if (addr.kind() === 'ipv4' && network.kind() === 'ipv4') {
        return (addr as ipaddr.IPv4).match(network as ipaddr.IPv4, mask)
      }
      if (addr.kind() === 'ipv6' && network.kind() === 'ipv6') {
        return (addr as ipaddr.IPv6).match(network as ipaddr.IPv6, mask)
      }
      return false
    })
  }
}
