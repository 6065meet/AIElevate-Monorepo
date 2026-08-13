import { spawn } from 'node:child_process'
import { runBuildWorkflow } from '@/src/libs/buildWorkflow'
import { ArgumentsHelper } from '@/src/libs/helpers/ArgumentsHelper'
import { logCliError } from '@/src/libs/helpers/cliErrors'
import { PresetLoader } from '@/src/libs/helpers/PresetLoader'
import {
  type CommandExecutionResult,
  detectRunningComposeFiles,
  extractComposeFilesFromApps
} from '@/src/utils/dockerCompose'
import { loadSelectedEcosystemDefinition } from '@/src/utils/ecosystemDefinition'
import { parseOnlySelection } from '@/src/utils/ecosystemSelection'
import { pathExists } from '@/src/utils/fileSystem'
import { logger } from '@/src/utils/logger'
import { resolveGeneratedEcosystemConfigPath } from '@/src/utils/paths'
import { assertNoPortConflicts } from '@/src/utils/portPreflight'
import { buildStopArgs } from '@/src/utils/stackStop'

/**
 * Localstack startup orchestrator.
 * - `npm run stack:start`: stop -> port preflight -> pm2 flush -> pm2 start -> pm2 logs
 * - `npm run stack:build:start`: same flow, with a build step first
 */

type CommandResult = {
  code: number | null
  signal: NodeJS.Signals | null
}

type CapturedCommandResult = CommandResult & {
  stdout: string
  stderr: string
}

const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const pm2Command = process.platform === 'win32' ? 'pm2.cmd' : 'pm2'

/**
 * Runs a command and resolves with its exit status and signal.
 */
async function runCommand(
  command: string,
  args: string[]
): Promise<CommandResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit' })

    child.on('error', reject)
    child.on('exit', (code, signal) => resolve({ code, signal }))
  })
}

/**
 * Runs a command and captures stdout/stderr for inspection.
 */
async function runCommandAndCapture(
  command: string,
  args: string[]
): Promise<CapturedCommandResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: ['inherit', 'pipe', 'pipe']
    })
    let stdout = ''
    let stderr = ''

    child.stdout.on('data', chunk => {
      stdout += chunk.toString()
    })

    child.stderr.on('data', chunk => {
      stderr += chunk.toString()
    })

    child.on('error', reject)
    child.on('exit', (code, signal) =>
      resolve({ code, signal, stdout, stderr })
    )
  })
}

/**
 * Prompts before stopping stack-managed Docker Compose resources.
 */
async function maybeStopRunningComposeResources(
  selectedAppNames?: string[]
): Promise<void> {
  const ecosystemDefinition = loadSelectedEcosystemDefinition(selectedAppNames)
  const composeFiles = extractComposeFilesFromApps(ecosystemDefinition.apps)

  if (composeFiles.length === 0) {
    return
  }

  const runningComposeFiles = await detectRunningComposeFiles(
    composeFiles,
    async (command, args): Promise<CommandExecutionResult> =>
      runCommandAndCapture(command, args)
  )

  if (runningComposeFiles.length === 0) {
    return
  }

  logger.warn(
    'Detected running Docker Compose resources managed by this stack from a previous session.'
  )
  logger.info('Compose files with running services:')
  for (const composeFile of runningComposeFiles) {
    logger.info(`- ${composeFile}`)
  }

  logger.info(
    'Stopping previously running Docker Compose resources before startup.'
  )

  for (const composeFile of runningComposeFiles) {
    const result = await runCommand('docker', [
      'compose',
      '-f',
      composeFile,
      'down',
      '--remove-orphans',
      '-v'
    ])

    if (result.signal) {
      process.kill(process.pid, result.signal)
      return
    }

    if (result.code !== 0) {
      process.exit(result.code ?? 1)
    }
  }
}

/**
 * Flushes all PM2 log files before startup.
 */
async function flushPm2Logs(): Promise<void> {
  const result = await runCommand(pm2Command, ['flush'])

  if (result.signal) {
    process.kill(process.pid, result.signal)
    return
  }

  if (result.code !== 0) {
    process.exit(result.code ?? 1)
  }
}

/**
 * Refreshes the generated ecosystem config on first startup so local prompts can run.
 */
async function maybeRefreshEcosystemConfigBeforeStart(
  shouldBuild: boolean,
  hasEcosystemConfig: boolean,
  buildArgs?: ReturnType<ArgumentsHelper['parse']>
): Promise<void> {
  if (shouldBuild) {
    return
  }

  if (hasEcosystemConfig) {
    return
  }

  if (!buildArgs) {
    buildArgs = new ArgumentsHelper().parse()
  }

  logger.info(
    'Refreshing the generated ecosystem config before startup to collect initial localstack configuration.'
  )
  await runBuildWorkflow(buildArgs)
}

/**
 * Orchestrates localstack startup: optional build, stop, compose cleanup, preflight, start, logs.
 */
async function main(): Promise<void> {
  const cliArgs = process.argv.slice(2)
  const shouldBuild = cliArgs.includes('--build')
  const retainElasticState = cliArgs.includes('--retain-elastic-state')
  const { selectedAppNames, remainingArgs } = parseOnlySelection(
    cliArgs.filter(arg => arg !== '--build' && arg !== '--retain-elastic-state')
  )
  const localstackRoot = process.cwd()
  const ecosystemPath = resolveGeneratedEcosystemConfigPath(localstackRoot)
  const hasEcosystemConfig = await pathExists(ecosystemPath)
  const buildArgs =
    shouldBuild || !hasEcosystemConfig
      ? new ArgumentsHelper().parse(remainingArgs)
      : undefined

  logger.info(await PresetLoader.getAvailablePresetHelp())

  if (shouldBuild && buildArgs) {
    await runBuildWorkflow(buildArgs)
  }

  const stopResult = await runCommand(
    npmCommand,
    buildStopArgs({ selectedAppNames, retainElasticState })
  )

  if (stopResult.signal) {
    process.kill(process.pid, stopResult.signal)
    return
  }

  if (stopResult.code !== 0) {
    process.exit(stopResult.code ?? 1)
  }

  await maybeRefreshEcosystemConfigBeforeStart(
    shouldBuild,
    hasEcosystemConfig,
    buildArgs
  )

  await maybeStopRunningComposeResources(selectedAppNames)

  await assertNoPortConflicts(loadSelectedEcosystemDefinition(selectedAppNames))

  await flushPm2Logs()

  const pm2StartArgs = ['start', 'dist/ecosystem.config.js', '--update-env']
  if (selectedAppNames && selectedAppNames.length > 0) {
    pm2StartArgs.push('--only', selectedAppNames.join(','))
  }

  const startResult = await runCommand(pm2Command, pm2StartArgs)

  if (startResult.signal) {
    process.kill(process.pid, startResult.signal)
    return
  }

  if (startResult.code !== 0) {
    process.exit(startResult.code ?? 1)
  }

  const logsChild = spawn(pm2Command, ['logs', ...(selectedAppNames ?? [])], {
    stdio: 'inherit'
  })

  /**
   * Forwards termination signals to the PM2 logs child process.
   */
  const forwardSignal = (signal: NodeJS.Signals) => {
    if (!logsChild.killed) {
      logsChild.kill(signal)
    }
  }

  process.on('SIGINT', () => forwardSignal('SIGINT'))
  process.on('SIGTERM', () => forwardSignal('SIGTERM'))
  process.on('SIGHUP', () => forwardSignal('SIGHUP'))

  logsChild.on('error', error => {
    console.error(error)
    process.exit(1)
  })

  logsChild.on('exit', (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal)
      return
    }

    process.exit(code ?? 0)
  })
}

void main().catch(async error => {
  await logCliError(error)
  process.exit(1)
})
