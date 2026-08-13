export type EcosystemApp = {
  name?: string
  env?: Record<string, unknown>
  args?: string | string[]
}

type AppPort = {
  key: string
  port: string
}

export type ServicePortMetadata = {
  port: string
  debugPort?: string
  extraPorts?: Array<{ label: string; port: string }>
}

export type EcosystemPortsMetadata = Record<string, ServicePortMetadata>

/**
 * Runtime validation for one PM2 app loaded from ecosystem config.
 */
export function isEcosystemApp(value: unknown): value is EcosystemApp {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false
  }

  const candidate = value as Record<string, unknown>

  if (candidate.name !== undefined && typeof candidate.name !== 'string') {
    return false
  }

  if (
    candidate.env !== undefined &&
    (!candidate.env ||
      typeof candidate.env !== 'object' ||
      Array.isArray(candidate.env))
  ) {
    return false
  }

  if (candidate.args === undefined) {
    return true
  }

  if (typeof candidate.args === 'string') {
    return true
  }

  return Array.isArray(candidate.args)
    ? candidate.args.every(arg => typeof arg === 'string')
    : false
}

/**
 * Runtime validation for PM2 apps loaded from ecosystem config.
 */
export function isEcosystemApps(value: unknown): value is EcosystemApp[] {
  return Array.isArray(value) && value.every(isEcosystemApp)
}

/**
 * Parses a numeric port string if valid.
 */
function parsePort(value: unknown): string | undefined {
  const normalized = String(value ?? '').trim()
  if (!normalized) {
    return undefined
  }

  const parsed = Number.parseInt(normalized, 10)
  if (Number.isNaN(parsed) || parsed <= 0 || parsed > 65535) {
    return undefined
  }

  return String(parsed)
}

/**
 * Converts PM2 args value to a string array.
 */
function argsToArray(args: string | string[] | undefined): string[] {
  if (Array.isArray(args)) {
    return args
  }

  if (typeof args === 'string' && args.trim()) {
    return [args]
  }

  return []
}

/**
 * Normalizes a *_PORT env key to a display label.
 */
function toPortLabel(portKey: string): string {
  return portKey
    .replace(/_PORT$/, '')
    .replace(/_/g, '-')
    .toLowerCase()
}

/**
 * Env keys that end with _PORT but are configuration values, not service ports.
 */
const NON_PORT_ENV_KEYS = new Set(['POSTGRES_PORT'])

/**
 * Collects app port entries from env and args.
 */
function collectAppPorts(app: EcosystemApp): AppPort[] {
  const result: AppPort[] = []
  const seen = new Set<string>()

  const add = (key: string, value: unknown) => {
    const port = parsePort(value)
    if (!port) {
      return
    }

    const dedupeKey = `${key}:${port}`
    if (seen.has(dedupeKey)) {
      return
    }

    seen.add(dedupeKey)
    result.push({ key, port })
  }

  for (const [key, value] of Object.entries(app.env ?? {})) {
    if (
      (key === 'PORT' || key.endsWith('_PORT')) &&
      !NON_PORT_ENV_KEYS.has(key)
    ) {
      add(key, value)
    }
  }

  const args = argsToArray(app.args)
  for (let index = 0; index < args.length; index += 1) {
    const token = args[index]
    const next = args[index + 1]

    if (token === '--port') {
      add('PORT', next)
      continue
    }

    if (token === '--listen' && typeof next === 'string') {
      const listenMatch = next.match(/:(\d+)$/)
      add('DEBUG_PORT', listenMatch?.[1])
      continue
    }

    const portForwardMatch = token.match(/^(\d+):(\d+)$/)
    if (portForwardMatch) {
      add('PORT', portForwardMatch[1])
    }
  }

  return result
}

/**
 * Builds service-port metadata for one PM2 app.
 */
export function buildServicePortMetadata(
  app: EcosystemApp
): ServicePortMetadata | undefined {
  const appPorts = collectAppPorts(app)
  if (appPorts.length === 0) {
    return undefined
  }

  const preferredPrimaryKeys = ['PORT', 'REDIS_PORT']
  const debugPort = appPorts.find(entry => entry.key === 'DEBUG_PORT')?.port
  const preferredPrimary = preferredPrimaryKeys
    .map(key => appPorts.find(entry => entry.key === key))
    .find(Boolean)
  const fallbackPrimary = appPorts.find(entry => entry.key !== 'DEBUG_PORT')
  const primary = preferredPrimary ?? fallbackPrimary

  if (!primary) {
    return undefined
  }

  const extraPorts = appPorts
    .filter(entry => entry.port !== primary.port || entry.key !== primary.key)
    .filter(entry => !(entry.key === 'DEBUG_PORT' && entry.port === debugPort))
    .map(entry => ({ label: toPortLabel(entry.key), port: entry.port }))

  return {
    port: primary.port,
    debugPort,
    extraPorts: extraPorts.length > 0 ? extraPorts : undefined
  }
}

/**
 * Builds stable ports metadata for all PM2 apps.
 */
export function buildEcosystemPortsMetadata(
  apps: EcosystemApp[]
): EcosystemPortsMetadata {
  const metadata: EcosystemPortsMetadata = {}

  for (const app of apps) {
    const appName = app.name ?? 'unknown-app'
    const appMetadata = buildServicePortMetadata(app)
    if (appMetadata) {
      metadata[appName] = appMetadata
    }
  }

  return metadata
}

/**
 * Runtime validation for ports metadata loaded from ecosystem config.
 */
export function isEcosystemPortsMetadata(
  value: unknown
): value is EcosystemPortsMetadata {
  if (!value || typeof value !== 'object') {
    return false
  }

  for (const metadata of Object.values(value)) {
    if (!metadata || typeof metadata !== 'object') {
      return false
    }

    const port = (metadata as { port?: unknown }).port
    if (!parsePort(port)) {
      return false
    }
  }

  return true
}

/**
 * Builds preflight port usage map from metadata.
 */
export function buildPortUsageFromMetadata(
  metadata: EcosystemPortsMetadata
): Map<number, Set<string>> {
  const usage = new Map<number, Set<string>>()

  const add = (portAsString: string, appName: string) => {
    const port = Number.parseInt(portAsString, 10)
    if (Number.isNaN(port) || port <= 0 || port > 65535) {
      return
    }

    const appsForPort = usage.get(port) ?? new Set<string>()
    appsForPort.add(appName)
    usage.set(port, appsForPort)
  }

  for (const [appName, appMetadata] of Object.entries(metadata)) {
    add(appMetadata.port, appName)

    if (appMetadata.debugPort) {
      add(appMetadata.debugPort, appName)
    }

    for (const extraPort of appMetadata.extraPorts ?? []) {
      add(extraPort.port, appName)
    }
  }

  return usage
}

/**
 * Builds preflight port usage map directly from PM2 apps.
 * Used as a fallback for ecosystem files generated before `ports` metadata existed.
 */
export function buildPortUsageFromApps(
  apps: EcosystemApp[]
): Map<number, Set<string>> {
  const metadata = buildEcosystemPortsMetadata(apps)
  return buildPortUsageFromMetadata(metadata)
}
