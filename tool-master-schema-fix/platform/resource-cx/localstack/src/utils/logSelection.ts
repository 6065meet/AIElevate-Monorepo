import type { EcosystemApp } from '@/src/utils/ecosystemPorts'

/**
 * Resolves a user-provided service/app name to generated PM2 app names.
 */
export function resolveLogAppNames(
  apps: EcosystemApp[],
  requestedName?: string
): string[] | undefined {
  const normalizedName = requestedName?.trim()
  if (!normalizedName) {
    return undefined
  }

  const appNames = apps
    .map(app => app.name)
    .filter(
      (value): value is string => typeof value === 'string' && value.length > 0
    )
  const appNameSet = new Set(appNames)
  const candidates = getLogNameCandidates(normalizedName)

  for (const candidate of candidates) {
    if (appNameSet.has(candidate)) {
      return [candidate]
    }
  }

  for (const candidate of candidates) {
    const matches = appNames
      .filter(appName => appName.startsWith(`${candidate}-`))
      .sort((left, right) => left.localeCompare(right))

    if (matches.length > 0) {
      return matches
    }
  }

  throw new Error(
    `Unknown app name "${normalizedName}". Available apps: ${appNames.sort((left, right) => left.localeCompare(right)).join(', ') || 'none'}.`
  )
}

/**
 * Returns accepted aliases for log selection.
 */
function getLogNameCandidates(requestedName: string): string[] {
  const candidates = [requestedName]

  if (requestedName.startsWith('service-')) {
    candidates.push(requestedName.replace(/^service-/, ''))
  }

  const aliases: Record<string, string[]> = {
    elasticsearch: ['elasticsearch-local', 'elasticsearch-port-forward'],
    'platform-es-http': ['elasticsearch-local', 'elasticsearch-port-forward'],
    postgres: ['postgresql-local', 'postgresql-port-forward'],
    postgresql: ['postgresql-local', 'postgresql-port-forward'],
    'platform-postgres': ['postgresql-local', 'postgresql-port-forward'],
    ollama: ['ollama-local']
  }

  candidates.push(...(aliases[requestedName] ?? []))

  return [...new Set(candidates)]
}
