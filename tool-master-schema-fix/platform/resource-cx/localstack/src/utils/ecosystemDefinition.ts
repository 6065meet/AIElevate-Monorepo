import { readFileSync } from 'node:fs'
import {
  isEcosystemApps,
  isEcosystemPortsMetadata
} from '@/src/utils/ecosystemPorts'
import {
  type EcosystemDefinition,
  filterEcosystemDefinition,
  validateSelectedAppNames
} from '@/src/utils/ecosystemSelection'
import { resolveGeneratedEcosystemConfigPath } from '@/src/utils/paths'

/**
 * Reads the generated PM2 ecosystem config file content.
 */
export function readEcosystemConfigContent(
  ecosystemConfigPath = resolveGeneratedEcosystemConfigPath(process.cwd())
): string | undefined {
  try {
    return readFileSync(ecosystemConfigPath, 'utf8')
  } catch {
    return undefined
  }
}

/**
 * Loads generated ecosystem definition (apps + optional ports metadata).
 */
export function loadEcosystemDefinition(
  ecosystemPath = resolveGeneratedEcosystemConfigPath(process.cwd())
): EcosystemDefinition {
  let ecosystemModule: unknown
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    ecosystemModule = require(ecosystemPath)
  } catch (error) {
    throw new Error(
      `Cannot load generated ecosystem config at ${ecosystemPath}. Run \`npm run stack:build\` first. ${String(error)}`
    )
  }

  if (!ecosystemModule || typeof ecosystemModule !== 'object') {
    throw new Error(
      `Invalid ecosystem config at ${ecosystemPath}: expected an exported object.`
    )
  }

  const apps = Reflect.get(ecosystemModule, 'apps')
  if (!isEcosystemApps(apps)) {
    throw new Error(
      `Invalid ecosystem config at ${ecosystemPath}: expected an \`apps\` array with PM2 app objects.`
    )
  }

  const ports = Reflect.get(ecosystemModule, 'ports')

  return {
    apps,
    ports: isEcosystemPortsMetadata(ports) ? ports : undefined
  }
}

/**
 * Loads generated ecosystem definition, returning undefined when unavailable.
 */
export function tryLoadEcosystemDefinition(
  ecosystemPath = resolveGeneratedEcosystemConfigPath(process.cwd())
): EcosystemDefinition | undefined {
  try {
    return loadEcosystemDefinition(ecosystemPath)
  } catch {
    return undefined
  }
}

/**
 * Loads and filters generated ecosystem definition for the selected PM2 app subset.
 */
export function loadSelectedEcosystemDefinition(
  selectedAppNames?: string[],
  ecosystemPath = resolveGeneratedEcosystemConfigPath(process.cwd())
): EcosystemDefinition {
  const ecosystemDefinition = loadEcosystemDefinition(ecosystemPath)
  validateSelectedAppNames(ecosystemDefinition.apps, selectedAppNames)
  return filterEcosystemDefinition(ecosystemDefinition, selectedAppNames)
}

/**
 * Loads and filters generated ecosystem definition, returning undefined when unavailable.
 */
export function tryLoadSelectedEcosystemDefinition(
  selectedAppNames?: string[],
  ecosystemPath = resolveGeneratedEcosystemConfigPath(process.cwd())
): EcosystemDefinition | undefined {
  const ecosystemDefinition = tryLoadEcosystemDefinition(ecosystemPath)

  if (!ecosystemDefinition) {
    return undefined
  }

  validateSelectedAppNames(ecosystemDefinition.apps, selectedAppNames)
  return filterEcosystemDefinition(ecosystemDefinition, selectedAppNames)
}
