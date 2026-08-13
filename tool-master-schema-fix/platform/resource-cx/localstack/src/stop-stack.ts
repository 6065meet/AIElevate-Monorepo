import { spawn } from 'node:child_process'
import { tryLoadEcosystemDefinition } from '@/src/utils/ecosystemDefinition'
import { parseOnlySelection } from '@/src/utils/ecosystemSelection'
import { logger } from '@/src/utils/logger'
import {
  buildSelectedPm2DeleteArgs,
  shouldRetainElasticState,
  validateSelectedAppNamesWhenAvailable
} from '@/src/utils/stackStop'

const pm2Command = process.platform === 'win32' ? 'pm2.cmd' : 'pm2'
const dockerCommand = process.platform === 'win32' ? 'docker.exe' : 'docker'
const elasticsearchComposeFile =
  'src/templates/docker-compose.elasticsearch.yml'
const elasticsearchDataVolume = 'localstack-elasticsearch-data'

type CommandResult = {
  code: number | null
  signal: NodeJS.Signals | null
}

async function runCommand(
  command: string,
  args: string[],
  options: { ignoreFailure?: boolean } = {}
): Promise<CommandResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit' })

    child.on('error', error => {
      if (options.ignoreFailure) {
        logger.warn(`${command} ${args.join(' ')} failed: ${error.message}`)
        resolve({ code: 1, signal: null })
        return
      }

      reject(error)
    })
    child.on('exit', (code, signal) => {
      resolve({ code, signal })
    })
  })
}

async function runRequiredCommand(
  command: string,
  args: string[]
): Promise<void> {
  const result = await runCommand(command, args)

  if (result.signal) {
    process.kill(process.pid, result.signal)
    return
  }

  if (result.code !== 0) {
    process.exit(result.code ?? 1)
  }
}

async function stopPm2(): Promise<void> {
  await runCommand(pm2Command, ['delete', 'all'], { ignoreFailure: true })
  await runCommand(pm2Command, ['flush'], { ignoreFailure: true })
  await runRequiredCommand(pm2Command, ['save', '--force'])
}

async function stopSelectedPm2(appNames: string[]): Promise<void> {
  for (const args of buildSelectedPm2DeleteArgs(appNames)) {
    await runCommand(pm2Command, args, { ignoreFailure: true })
  }
  await runRequiredCommand(pm2Command, ['save', '--force'])
}

async function removeElasticState(): Promise<void> {
  await runCommand(
    dockerCommand,
    ['compose', '-f', elasticsearchComposeFile, 'down', '--remove-orphans'],
    { ignoreFailure: true }
  )
  const inspectResult = await runCommand(
    dockerCommand,
    ['volume', 'inspect', elasticsearchDataVolume],
    { ignoreFailure: true }
  )
  if (inspectResult.code !== 0) {
    logger.info(
      `No local Elasticsearch state volume found: ${elasticsearchDataVolume}`
    )
    return
  }

  logger.info(
    `Removing local Elasticsearch state volume: ${elasticsearchDataVolume}`
  )
  await runRequiredCommand(dockerCommand, [
    'volume',
    'rm',
    elasticsearchDataVolume
  ])
}

async function main(): Promise<void> {
  const cliArgs = process.argv.slice(2)
  const { selectedAppNames } = parseOnlySelection(cliArgs)
  const retainElasticState = shouldRetainElasticState(cliArgs)

  if (selectedAppNames && selectedAppNames.length > 0) {
    const validated = validateSelectedAppNamesWhenAvailable(
      tryLoadEcosystemDefinition(),
      selectedAppNames
    )

    if (!validated) {
      logger.warn(
        'No generated ecosystem config found; stopping the selected PM2 apps without validating their names.'
      )
    }

    await stopSelectedPm2(selectedAppNames)
    logger.info(
      'Retaining local Elasticsearch state volume for selected-service stop.'
    )
    return
  }

  await stopPm2()

  if (retainElasticState) {
    logger.info(
      `Retaining local Elasticsearch state volume: ${elasticsearchDataVolume}`
    )
    return
  }

  await removeElasticState()
}

void main().catch(error => {
  console.error(error)
  process.exit(1)
})
