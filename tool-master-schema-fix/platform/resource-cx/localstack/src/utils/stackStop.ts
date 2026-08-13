import {
  type EcosystemDefinition,
  validateSelectedAppNames
} from '@/src/utils/ecosystemSelection'

/**
 * Whether the stop request asked to keep the local ElasticSearch data volume.
 */
export function shouldRetainElasticState(args: string[]): boolean {
  return args.includes('--retain-elastic-state')
}

/**
 * Builds the `npm run stack:stop` argument list used by the startup orchestrator.
 *
 * A selected-service start only stops the apps it is about to restart, so it
 * never reaches the ElasticSearch teardown path and does not forward the
 * retention flag.
 */
export function buildStopArgs(options: {
  selectedAppNames?: string[]
  retainElasticState: boolean
}): string[] {
  const stopArgs = ['run', 'stack:stop']

  if (options.selectedAppNames && options.selectedAppNames.length > 0) {
    stopArgs.push('--', '--only', options.selectedAppNames.join(','))
    return stopArgs
  }

  if (options.retainElasticState) {
    stopArgs.push('--', '--retain-elastic-state')
  }

  return stopArgs
}

/**
 * Builds one `pm2 delete <app>` invocation per selected app.
 *
 * PM2 fails the whole command when any name in a multi-app delete is missing,
 * so selected stops delete one at a time.
 */
export function buildSelectedPm2DeleteArgs(appNames: string[]): string[][] {
  return appNames.map(appName => ['delete', appName])
}

/**
 * Validates a selected app list against the generated ecosystem config when one
 * is available.
 *
 * A missing config is not fatal on the stop path. `stack:start:only` stops
 * before it refreshes the ecosystem, so hard-failing here would break the
 * first-run flow, and a stop should still be able to clean up PM2 apps after
 * `dist/` has been removed.
 */
export function validateSelectedAppNamesWhenAvailable(
  ecosystemDefinition: EcosystemDefinition | undefined,
  selectedAppNames: string[]
): boolean {
  if (!ecosystemDefinition) {
    return false
  }

  validateSelectedAppNames(ecosystemDefinition.apps, selectedAppNames)
  return true
}
