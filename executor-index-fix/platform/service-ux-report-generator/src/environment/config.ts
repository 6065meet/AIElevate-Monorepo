import type { PaperFormat, PDFMargin, PuppeteerLifeCycleEvent } from 'puppeteer'
/**
 * Create a new configuration.
 */
export function createConfiguration(): Config {
  return baseConfig
}
export enum EnvironmentEnum {
  PRODUCTION = 'prod',
  DEVELOPMENT = 'dev',
  TEST = 'test',
  STAGING = 'staging',
  LOCAL = 'local'
}

export const DEFAULT_CONFIG = {
  PORT: 4000,
  HEADLESS: true,
  PDF_FORMAT: 'letter' as PaperFormat,
  PDF_PRINT_BACKGROUND: true,
  PDF_MARGIN: {
    top: '20px',
    right: '20px',
    bottom: '20px',
    left: '20px'
  } as PDFMargin,
  NAVIGATION_WAIT_UNTIL: 'domcontentloaded' as PuppeteerLifeCycleEvent, // Type assertion for Puppeteer
  ALLOWED_DOMAINS: [
    'localhost',
    '127.0.0.1',
    'ailevate.com',
    'app.dev-env.eng.ailevate.com',
    'app.staging-env.eng.ailevate.com',
    'app.test-env.eng.ailevate.com'
  ],
  ALLOWED_PORTS: ['80', '443', '4000', '5173'], // Common allowed ports for web applications
  ENVIRONMENT: 'prod' as EnvironmentEnum,
  TRACING: {
    SERVICE_NAME: 'service-ux-report-generator' as string,
    SERVICE_NAMESPACE: 'front' as string
  }
} as const

const getPdfFormat = (format: string | undefined): PaperFormat | undefined => {
  if (!format) return undefined
  return (format as PaperFormat) || undefined
}
const getWaitUntil = (
  waitUntil: string | undefined
): PuppeteerLifeCycleEvent | PuppeteerLifeCycleEvent[] | undefined => {
  if (!waitUntil) return undefined
  // check if comma is present in the string
  if (waitUntil.includes(',')) {
    // split the string by comma and return as an array
    try {
      // Validate each event is a valid PuppeteerLifeCycleEvent}
      return waitUntil
        .split(',')
        .map(event => event.trim()) as PuppeteerLifeCycleEvent[]
    } catch (error) {
      console.error('Invalid waitUntil format:', error)
      return undefined
    }
  }
  return (waitUntil as PuppeteerLifeCycleEvent) || undefined
}
const getMarginValue = (
  value: string | undefined
): string | number | undefined => {
  if (value === undefined || value === '') return undefined
  // if it contains any non-numeric characters, return it as a string
  if (Number.isNaN(Number(value))) {
    return value
  }
  // if it is a number, return it as a number
  const numValue = Number(value)
  return Number.isNaN(numValue) ? value : numValue
}
/**
 * Configuration of the application.
 */
const getAllowedDomains = (envAllowedDomains: string | undefined): string[] => {
  if (!envAllowedDomains) return [...DEFAULT_CONFIG.ALLOWED_DOMAINS]
  return envAllowedDomains.split(',').map(domain => domain.trim())
}

const getAllowedPorts = (envAllowedPorts: string | undefined): string[] => {
  if (!envAllowedPorts) return [...DEFAULT_CONFIG.ALLOWED_PORTS]
  return envAllowedPorts.split(',').map(port => port.trim())
}

export const getEnvironment = (
  env: string | undefined
): EnvironmentEnum | undefined => {
  if (!env) return undefined
  switch (env.toLowerCase()) {
    case 'prod':
      return EnvironmentEnum.PRODUCTION
    case 'dev':
      return EnvironmentEnum.DEVELOPMENT
    case 'test':
      return EnvironmentEnum.TEST
    case 'staging':
      return EnvironmentEnum.STAGING
    case 'local':
      return EnvironmentEnum.LOCAL
    default:
      console.warn(`Unknown environment: ${env}. using default environment.`)
      return undefined
  }
}
const baseConfig = {
  PORT: process.env.PORT ? parseInt(process.env.PORT, 10) : DEFAULT_CONFIG.PORT,
  HEADLESS:
    process.env.HEADLESS === undefined
      ? DEFAULT_CONFIG.HEADLESS
      : process.env.HEADLESS.toLowerCase() === 'true',
  PDF_FORMAT: getPdfFormat(process.env.PDF_FORMAT) || DEFAULT_CONFIG.PDF_FORMAT,
  PDF_PRINT_BACKGROUND:
    process.env.PDF_PRINT_BACKGROUND === undefined
      ? DEFAULT_CONFIG.PDF_PRINT_BACKGROUND
      : process.env.PDF_PRINT_BACKGROUND.toLowerCase() === 'true',
  PDF_MARGIN: {
    top:
      getMarginValue(process.env.PDF_MARGIN_TOP) ||
      DEFAULT_CONFIG.PDF_MARGIN.top,
    right:
      getMarginValue(process.env.PDF_MARGIN_RIGHT) ||
      DEFAULT_CONFIG.PDF_MARGIN.right,
    bottom:
      getMarginValue(process.env.PDF_MARGIN_BOTTOM) ||
      DEFAULT_CONFIG.PDF_MARGIN.bottom,
    left:
      getMarginValue(process.env.PDF_MARGIN_LEFT) ||
      DEFAULT_CONFIG.PDF_MARGIN.left
  } as PDFMargin,
  NAVIGATION_WAIT_UNTIL:
    getWaitUntil(process.env.NAVIGATION_WAIT_UNTIL) ||
    DEFAULT_CONFIG.NAVIGATION_WAIT_UNTIL,
  // Convert comma-separated string
  ALLOWED_DOMAINS: getAllowedDomains(process.env.ALLOWED_DOMAINS),
  ALLOWED_PORTS: getAllowedPorts(process.env.ALLOWED_PORTS),
  DEBUG: process.env.DEBUG === 'true',
  ENVIRONMENT:
    getEnvironment(process.env.NODE_ENV) || DEFAULT_CONFIG.ENVIRONMENT,
  tracing: {
    otelEndpoint: process.env.OTEL_EXPORTER_OTLP_ENDPOINT || undefined,
    serviceName:
      process.env.SERVICE_NAME || DEFAULT_CONFIG.TRACING.SERVICE_NAME,
    serviceNamespace:
      process.env.SERVICE_NAMESPACE || DEFAULT_CONFIG.TRACING.SERVICE_NAMESPACE
  }
} as const

export type Config = typeof baseConfig
