import type {
  EcosystemApp,
  EcosystemPortsMetadata
} from '@/src/utils/ecosystemPorts'

export type EcosystemDefinition = {
  apps: EcosystemApp[]
  ports?: EcosystemPortsMetadata
}

type ParsedOnlySelection = {
  selectedAppNames?: string[]
  remainingArgs: string[]
}

/**
 * Parse optional `--only` selections while preserving unrelated forwarded args.
 */
export function parseOnlySelection(cliArgs: string[]): ParsedOnlySelection {
  const selectedAppNames: string[] = []
  const remainingArgs: string[] = []

  for (let index = 0; index < cliArgs.length; index += 1) {
    const currentArg = cliArgs[index]

    if (currentArg === '--only') {
      const nextArg = cliArgs[index + 1]

      if (!nextArg || nextArg.startsWith('--')) {
        throw new Error(
          'The `--only` option requires a comma-separated app list.'
        )
      }

      selectedAppNames.push(...splitSelectedApps(nextArg))
      index += 1
      continue
    }

    if (currentArg.startsWith('--only=')) {
      selectedAppNames.push(
        ...splitSelectedApps(currentArg.slice('--only='.length))
      )
      continue
    }

    remainingArgs.push(currentArg)
  }

  return {
    selectedAppNames:
      selectedAppNames.length > 0 ? [...new Set(selectedAppNames)] : undefined,
    remainingArgs
  }
}

/**
 * Ensure all selected app names exist in the generated ecosystem definition.
 */
export function validateSelectedAppNames(
  apps: EcosystemApp[],
  selectedAppNames?: string[]
): void {
  if (!selectedAppNames || selectedAppNames.length === 0) {
    return
  }

  const availableAppNames = apps
    .map(app => app.name)
    .filter(
      (value): value is string => typeof value === 'string' && value.length > 0
    )
    .sort((left, right) => left.localeCompare(right))
  const availableSet = new Set(availableAppNames)
  const missingAppNames = selectedAppNames.filter(
    name => !availableSet.has(name)
  )

  if (missingAppNames.length === 0) {
    return
  }

  throw new Error(
    `Unknown app name(s) for --only: ${missingAppNames.join(', ')}. Available apps: ${availableAppNames.join(', ') || 'none'}.`
  )
}

/**
 * Restrict the loaded ecosystem definition to a selected subset of PM2 apps.
 */
export function filterEcosystemDefinition(
  ecosystemDefinition: EcosystemDefinition,
  selectedAppNames?: string[]
): EcosystemDefinition {
  if (!selectedAppNames || selectedAppNames.length === 0) {
    return ecosystemDefinition
  }

  const selectedSet = new Set(selectedAppNames)

  return {
    apps: ecosystemDefinition.apps.filter(app =>
      typeof app.name === 'string' ? selectedSet.has(app.name) : false
    ),
    ports: ecosystemDefinition.ports
      ? Object.fromEntries(
          Object.entries(ecosystemDefinition.ports).filter(([appName]) =>
            selectedSet.has(appName)
          )
        )
      : undefined
  }
}

/**
 * Split a comma-separated app selection and reject empty values.
 */
function splitSelectedApps(rawValue: string): string[] {
  const appNames = rawValue
    .split(',')
    .map(value => value.trim())
    .filter(value => value.length > 0)

  if (appNames.length === 0) {
    throw new Error('The `--only` option requires at least one app name.')
  }

  return appNames
}
