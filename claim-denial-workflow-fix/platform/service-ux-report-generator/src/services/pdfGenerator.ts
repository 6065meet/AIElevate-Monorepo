import * as cookie from 'cookie'
import puppeteer, { type PaperFormat } from 'puppeteer'
import { createEnvironment } from '../environment'
import { isPageReady } from '../lib/helpers/isPageReady'

/**
 * @swagger
 * tags:
 *   name: PDF Generation
 *   description: PDF generation services
 */
export class PDFGenerator {
  private env = createEnvironment()
  debugConsoleLog(message?: any, ...optionalParams: any[]): void {
    if (this.env.config.DEBUG) {
      console.log(message, ...optionalParams)
    }
  }
  debugConsoleError(message?: any, ...optionalParams: any[]): void {
    if (this.env.config.DEBUG) {
      console.error(message, ...optionalParams)
    }
  }
  debugConsoleWarn(message?: any, ...optionalParams: any[]): void {
    if (this.env.config.DEBUG) {
      console.warn(message, ...optionalParams)
    }
  }
  /**
   * Validates if a URL's domain is in the allowed domains list
   * @param url The URL to validate
   * @returns true if the domain is allowed, false otherwise
   */
  private isUrlDomainAllowed(url: string): boolean {
    const allowedInsecureDomains = ['localhost', '127.0.0.1']
    try {
      const urlObj = new URL(url)
      const hostname = urlObj.hostname
      const protocol = urlObj.protocol

      // Ensure the protocol is HTTPS
      if (protocol !== 'https:' && !allowedInsecureDomains.includes(hostname)) {
        this.debugConsoleError('Invalid protocol:', protocol)
        return false
      }

      // Validate domain against allow-list
      const isDomainAllowed = this.env.config.ALLOWED_DOMAINS.some(domain => {
        // Check exact match or subdomain match (ends with .domain)
        return (
          hostname === domain ||
          (domain.startsWith('.') && hostname.endsWith(domain)) ||
          hostname.endsWith(`.${domain}`)
        )
      })

      if (!isDomainAllowed) {
        this.debugConsoleError('Domain not allowed:', hostname)
        return false
      }

      return true
    } catch (error) {
      this.debugConsoleError('Invalid URL format:', error)
      return false
    }
  }

  /**
   * Constructs a sanitized URL from a trusted base domain and validated path
   * @param url The original URL to sanitize
   * @returns A sanitized URL string
   * @throws Error if base domain is not found in the allowed domains list
   */
  private sanitizeUrl(url: string): string {
    const urlObj = new URL(url)

    // Validate the protocol
    if (urlObj.protocol !== 'https:' && urlObj.protocol !== 'http:') {
      throw new Error(
        `Invalid protocol: ${urlObj.protocol}. Only HTTP and HTTPS are allowed.`
      )
    }

    // Find matching base domain from allowed domains
    const baseDomain = this.env.config.ALLOWED_DOMAINS.find(
      domain =>
        urlObj.hostname === domain || urlObj.hostname.endsWith(`.${domain}`)
    )
    if (!baseDomain) {
      throw new Error(
        `Base domain not found or subdomain not allowed for URL: ${url}`
      )
    }

    // Reject unexpected ports
    if (urlObj.port && !this.env.config.ALLOWED_PORTS.includes(urlObj.port)) {
      throw new Error(`Port not allowed in URL: ${url}`)
    }

    // Reject path traversal attempts
    if (
      urlObj.pathname.includes('../') ||
      urlObj.pathname.includes('..%2F') ||
      urlObj.pathname.includes('%2e%2e%2f')
    ) {
      throw new Error(`Path traversal detected in URL: ${url}`)
    }

    // Remove potentially unsafe query parameters
    const unsafeParams = this.detectUnsafeQueryParams(urlObj.searchParams)
    if (unsafeParams.length > 0) {
      this.debugConsoleWarn(
        `Removing unsafe query parameters: ${unsafeParams.join(', ')}`
      )
      unsafeParams.forEach(param => {
        // Extract just the parameter name without the explanation
        const paramName = param.split(' ')[0]
        urlObj.searchParams.delete(paramName)
      })
    }

    // Construct the sanitized URL
    const portPart = urlObj.port ? `:${urlObj.port}` : ''
    return `${urlObj.protocol}//${urlObj.hostname}${portPart}${urlObj.pathname}${urlObj.search}`
  }
  /**
   * Generates a PDF from a URL
   * @param headers Headers to use for the request, including authentication cookies
   * @param url URL to generate PDF from (must be from an allowed domain)
   * @returns PDF as Uint8Array buffer
   * @throws Error if domain is not allowed
   */
  async generatePDF(
    headers: Record<string, string>,
    url: string
  ): Promise<Uint8Array> {
    // Validate URL against whitelist
    if (!this.isUrlDomainAllowed(url)) {
      throw new Error(
        `Domain not allowed: ${url}. Allowed domains: ${this.env.config.ALLOWED_DOMAINS.join(', ')}`
      )
    }

    const urlObj = new URL(url)
    const domain = urlObj.hostname

    this.debugConsoleLog(
      'Generating PDF for URL:',
      url,
      'with domain:',
      domain,
      'and headers:',
      headers,
      'cookie:',
      headers.cookie,
      'headless:',
      this.env.config.HEADLESS
    )

    const browser = await puppeteer.launch({
      headless: this.env.config.HEADLESS,
      acceptInsecureCerts: true,
      args: [
        '--no-sandbox',
        '--disable-gpu',
        '--disable-setuid-sandbox',
        '--disable-web-security'
      ]
    })
    const page = await browser.newPage()

    try {
      if (!this.isUrlDomainAllowed(url)) {
        throw new Error(`Unsafe URL detected, domain not allowed: ${url}`)
      }

      const constructedUrl = this.sanitizeUrl(url)
      this.debugConsoleLog('Constructed safe URL:', constructedUrl)

      const baseUrlWithProtocolAndPort = `${urlObj.protocol}//${domain}${urlObj.port ? `:${urlObj.port}` : ''}`
      const sanitizedBaseUrl = this.sanitizeUrl(baseUrlWithProtocolAndPort)

      if (!this.isUrlDomainAllowed(sanitizedBaseUrl)) {
        throw new Error(
          `Unsafe base URL detected, domain not allowed: ${sanitizedBaseUrl}`
        )
      }

      if (headers.cookie) {
        const parsedCookies = cookie.parse(headers.cookie)
        const cookies = Object.entries(parsedCookies).map(([name, value]) => ({
          name,
          value: value || '',
          domain: domain,
          path: '/',
          secure: urlObj.protocol === 'https:',
          httpOnly: false // Ensure cookies are accessible to the page
        }))

        if (cookies.length > 0) {
          // Set cookies before any navigation to ensure they're available
          await page.setCookie(...cookies)
          this.debugConsoleLog(
            'Cookies set using page.setCookie before navigation:',
            cookies
          )

          // Navigate to base URL first to establish the session
          await page.goto(sanitizedBaseUrl, {
            waitUntil: this.env.config.NAVIGATION_WAIT_UNTIL
          })
          this.debugConsoleLog(
            'Navigated to sanitized base URL for cookie establishment:',
            sanitizedBaseUrl
          )

          // Verify cookies were set correctly
          const setCookies = await browser.cookies()
          this.debugConsoleLog('Cookies after base URL navigation:', setCookies)

          // Wait for any potential redirects or session establishment
          await new Promise(resolve => setTimeout(resolve, 1000))
          this.debugConsoleLog('Waited for session establishment')
        } else {
          this.debugConsoleWarn(
            `No cookies to set for domain: ${domain}. This will likely result in PDF generation failure due to authentication issues.`
          )
        }
      } else {
        this.debugConsoleWarn(
          'No cookies provided in headers for domain:',
          domain
        )
      }

      // Navigate to actual target page
      this.debugConsoleLog('Navigating to target URL:', constructedUrl)
      await page.goto(constructedUrl, {
        waitUntil: this.env.config.NAVIGATION_WAIT_UNTIL
      })

      // wait for the page to be ready
      await isPageReady(page)

      // Check if we were redirected (common sign of authentication failure)
      const currentUrl = page.url()
      this.debugConsoleLog(
        'Page loaded. Expected URL:',
        constructedUrl,
        'Actual URL:',
        currentUrl
      )
      if (
        currentUrl !== constructedUrl &&
        !currentUrl.startsWith(constructedUrl)
      ) {
        this.debugConsoleWarn(
          'URL mismatch detected. This might indicate authentication failure or redirect.',
          'Expected:',
          constructedUrl,
          'Actual:',
          currentUrl
        )
      } else {
        this.debugConsoleLog('Page loaded successfully:', constructedUrl)
      }

      const pdfBuffer = await page.pdf({
        format: this.env.config.PDF_FORMAT as PaperFormat,
        printBackground: this.env.config.PDF_PRINT_BACKGROUND,
        margin: this.env.config.PDF_MARGIN
      })

      this.debugConsoleLog(
        'PDF generated successfully for URL:',
        constructedUrl
      )
      return pdfBuffer
    } finally {
      await browser.close()
      this.debugConsoleLog('Browser closed after PDF generation.')
    }
  }

  /**
   * Detects potentially unsafe query parameters in a URL
   * @param searchParams The URLSearchParams object to check
   * @returns Array of unsafe parameter names found
   */
  private detectUnsafeQueryParams(searchParams: URLSearchParams): string[] {
    const unsafeParamPatterns = [
      // Script injection patterns
      /^(?:javascript|script|eval|vbscript|expression)/i,
      // Common exploit parameters
      /^(?:exec|execute|ping|query|command|cmd|system|passthru|shell)/i,
      // File operations
      /^(?:file|upload|download|delete|remove|write|read)/i,
      // SQL injection related
      /^(?:sql|select|union|insert|update|delete|drop|alter)/i,
      // Path traversal
      /^(?:path|directory|folder)/i,
      // Other dangerous patterns
      /^(?:admin|root|login|auth|passwd|password)/i
    ]

    // Dangerous parameter values patterns
    const unsafeValuePatterns = [
      // Script tags and JavaScript URIs
      /<script|javascript:|data:text\/html|base64/i,
      // SQL injection patterns
      /['";]|--|\/\*|\*\/|union\s+select|select\s+.*\s+from/i,
      // Command injection
      /[;&|`$]|\$\(|\(\)|\/bin\/(?:ba)?sh/i,
      // Path traversal
      /\.\.\/|%2e%2e%2f|%252e%252e%252f/i,
      // XML/SSRF injection
      /<!\[CDATA|<!ENTITY|<!DOCTYPE|<\?xml/i
    ]

    const unsafeParams: string[] = []

    // Check each parameter name and value against unsafe patterns
    searchParams.forEach((value, name) => {
      // Check parameter names
      if (unsafeParamPatterns.some(pattern => pattern.test(name))) {
        unsafeParams.push(`${name} (suspicious parameter name)`)
      }

      // Check parameter values
      if (unsafeValuePatterns.some(pattern => pattern.test(value))) {
        unsafeParams.push(`${name} (suspicious value)`)
      }

      // Check for extremely long values which might indicate an attack
      if (value.length > 2000) {
        unsafeParams.push(`${name} (excessive length: ${value.length} chars)`)
      }
    })

    return unsafeParams
  }
}
