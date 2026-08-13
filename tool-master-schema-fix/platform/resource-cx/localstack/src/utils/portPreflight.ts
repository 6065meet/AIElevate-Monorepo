import { createServer } from 'node:net'
import {
  buildPortUsageFromApps,
  buildPortUsageFromMetadata
} from '@/src/utils/ecosystemPorts'
import type { EcosystemDefinition } from '@/src/utils/ecosystemSelection'

export type PortConflict = {
  port: number
  apps: string[]
}

type PortAvailabilityChecker = (port: number) => Promise<boolean>

/**
 * Checks whether a TCP port is currently available on localhost.
 */
export async function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = createServer()

    server.once('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'EADDRINUSE') {
        resolve(false)
        return
      }

      resolve(false)
    })

    server.once('listening', () => {
      server.close(() => resolve(true))
    })

    server.listen(port, '127.0.0.1')
  })
}

/**
 * Finds startup port conflicts for a generated ecosystem definition.
 */
export async function findPortConflicts(
  ecosystemDefinition: EcosystemDefinition,
  checkPortAvailability: PortAvailabilityChecker = isPortAvailable
): Promise<PortConflict[]> {
  const usage = ecosystemDefinition.ports
    ? buildPortUsageFromMetadata(ecosystemDefinition.ports)
    : buildPortUsageFromApps(ecosystemDefinition.apps)
  const conflicts: PortConflict[] = []

  for (const [port, appNames] of usage.entries()) {
    const available = await checkPortAvailability(port)
    if (!available) {
      conflicts.push({
        port,
        apps: [...appNames].sort((a, b) => a.localeCompare(b))
      })
    }
  }

  return conflicts.sort((a, b) => a.port - b.port)
}

/**
 * Runs startup preflight and blocks when required ports are already in use.
 */
export async function assertNoPortConflicts(
  ecosystemDefinition: EcosystemDefinition,
  checkPortAvailability: PortAvailabilityChecker = isPortAvailable
): Promise<void> {
  const conflicts = await findPortConflicts(
    ecosystemDefinition,
    checkPortAvailability
  )

  if (conflicts.length === 0) {
    return
  }

  console.error(
    '\nPort preflight failed. The following required ports are already in use by non-localstack processes:'
  )

  for (const conflict of conflicts) {
    console.error(
      `- ${conflict.port} (required by: ${conflict.apps.join(', ')}) | inspect: lsof -i :${conflict.port}`
    )
  }

  throw new Error('Resolve the port conflicts and retry.')
}
