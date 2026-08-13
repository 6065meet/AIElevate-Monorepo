import ipaddr from 'ipaddr.js'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { normalizeClientIp } from '@/src/lib/normalizeClientIp'

/**
 * Service to handle access control based on email domains and IP addresses.
 */
export class AccessControlService extends BaseEnvironment {
  private domainActive = false
  private allowedDomains = new Set<string>()
  private ipActive = false
  private ipEntries: Array<[ipaddr.IPv4 | ipaddr.IPv6, number]> = []

  private readonly _defaultAccessCheckOptions = { bypassAdminCheck: false }

  /**
   * Refreshes the access control configuration by fetching the latest settings from the data service.
   */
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
          // Keep allow-list entries and request IPs in the same canonical form.
          const network = ipaddr.process(normalizeClientIp(range))
          const parsedMask = bits
            ? Number.parseInt(bits, 10)
            : network.kind() === 'ipv6'
              ? 128
              : 32

          // Prevent invalid masks when normalization changes IPv6 loopback to IPv4.
          const maxMask = network.kind() === 'ipv6' ? 128 : 32
          const mask = Number.isFinite(parsedMask)
            ? Math.max(0, Math.min(parsedMask, maxMask))
            : maxMask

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

  /**
   * Check if the email's domain is allowed based on the current configuration.
   */
  public isEmailDomainAllowed(
    roles: string[],
    email: string,
    options = this._defaultAccessCheckOptions
  ): boolean {
    const hasAdminRole = Array.isArray(roles) && roles.includes('role_admin')

    // Admins bypass domain checks
    if (hasAdminRole && !options.bypassAdminCheck) {
      return true
    }

    if (!this.domainActive) {
      this.logger.debug({
        message: '[AccessControl] Email domain validation bypassed',
        metadata: { reason: 'domain_filter_inactive' }
      })
      return true
    }

    const normalizedDomain = this._extractEmailDomain(email)
    if (!normalizedDomain) {
      this.logger.debug({
        message: '[AccessControl] Email domain validation failed',
        metadata: {
          reason: 'invalid_email_format',
          inputLength: email.length
        }
      })
      return false
    }

    const isAllowed = this.allowedDomains.has(normalizedDomain)
    if (!isAllowed) {
      this.logger.debug({
        message: '[AccessControl] Email domain rejected',
        metadata: {
          domain: normalizedDomain,
          configuredDomains: Array.from(this.allowedDomains)
        }
      })
    }

    return isAllowed
  }

  /**
   * Check if the given IP address is allowed based on the current configuration.
   */
  public isIpAllowed(
    roles: string[],
    ip: string,
    options = this._defaultAccessCheckOptions
  ): boolean {
    const hasAdminRole = Array.isArray(roles) && roles.includes('role_admin')

    // Admins bypass IP checks
    if (hasAdminRole && !options.bypassAdminCheck) {
      return true
    }

    if (!this.ipActive) {
      this.logger.debug({
        message: '[AccessControl] IP validation bypassed',
        metadata: { reason: 'ip_filter_inactive' }
      })
      return true
    }

    let addr: ipaddr.IPv4 | ipaddr.IPv6
    try {
      // `process` normalizes IPv4-mapped IPv6 addresses to improve matching.
      addr = ipaddr.process(normalizeClientIp(ip))
    } catch {
      this.logger.debug({
        message: '[AccessControl] IP validation failed',
        metadata: {
          reason: 'invalid_ip_format',
          ip
        }
      })
      return false
    }

    const addrKind = addr.kind()
    for (const [network, mask] of this.ipEntries) {
      const networkKind = network.kind()
      if (addrKind !== networkKind) {
        continue
      }

      if (addrKind === 'ipv4') {
        const matched = (addr as ipaddr.IPv4).match(
          network as ipaddr.IPv4,
          mask
        )
        if (matched) {
          this.logger.debug({
            message: '[AccessControl] IP accepted',
            metadata: {
              ip,
              matchedRange: `${network.toNormalizedString()}/${mask}`
            }
          })
          return true
        }
        continue
      }

      const matched = (addr as ipaddr.IPv6).match(network as ipaddr.IPv6, mask)
      if (matched) {
        this.logger.debug({
          message: '[AccessControl] IP accepted',
          metadata: {
            ip,
            matchedRange: `${network.toNormalizedString()}/${mask}`
          }
        })
        return true
      }
    }

    this.logger.debug({
      message: '[AccessControl] IP rejected',
      metadata: {
        ip,
        ipKind: addrKind,
        configuredRanges: this.ipEntries.map(
          ([network, mask]) => `${network.toNormalizedString()}/${mask}`
        )
      }
    })

    return false
  }

  /**
   * Extracts the domain from an email address. Returns null if the format is invalid.
   */
  private _extractEmailDomain(email: string): string | null {
    const userEmail = email.trim()

    if (!userEmail) {
      return null
    }

    const atIndex = userEmail.lastIndexOf('@')
    if (atIndex <= 0 || atIndex === userEmail.length - 1) {
      return null
    }

    if (userEmail.indexOf('@') !== atIndex) {
      return null
    }

    return userEmail.slice(atIndex + 1).toLowerCase()
  }
}
