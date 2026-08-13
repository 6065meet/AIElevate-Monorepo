import type { Server } from 'node:http'
import type { Express } from 'express'
import { App } from '@/src/App'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'

/**
 * Create the app with a new environment container.
 */
export async function createApp(
  environmentContainer: EnvironmentContainer
): Promise<{
  expressApp: Express
  server: Server
  environmentContainer: EnvironmentContainer
}> {
  const { expressApp, server } = new App(environmentContainer).create().start()

  return { expressApp, server, environmentContainer }
}
