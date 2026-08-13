import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { stdin as input, stdout as output } from 'node:process'
import { createInterface } from 'node:readline/promises'
import type { StartOptions } from 'pm2'
import { ArgumentsHelper } from './libs/helpers/ArgumentsHelper'
import { logCliError } from './libs/helpers/cliErrors'
import { generateStartOptions } from './libs/startOptions'
import { logger } from './utils/logger'

/**
 * Script that generates .env files for all services based on the PM2 start options.
 * Used to be able to start services without PM2, mainly for debugging purposes.
 */

/**
 * Returns true when the PM2 start option targets a service-* directory.
 */
function isServiceStartOption(startOption: StartOptions): boolean {
  return Boolean(startOption.cwd?.includes('service-'))
}

/**
 * Serializes values in .env-compatible format.
 */
function formatEnvValue(value: string): string {
  if (value === '') {
    return '""'
  }

  if (/\r|\n/.test(value)) {
    return JSON.stringify(value)
  }

  if (/\s|#|"|'|`/.test(value)) {
    return JSON.stringify(value)
  }

  return value
}

/**
 * Converts an env object to .env file content.
 */
function stringifyEnv(env: StartOptions['env']): string {
  const entries = Object.entries(env ?? {})
    .filter(([, value]) => value !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${formatEnvValue(String(value))}`)

  return `${entries.join('\n')}\n`
}

/**
 * Writes one .env file for each service start option.
 */
async function writeEnvFilesFromStartOptions(startOptions: StartOptions[]) {
  let written = 0

  for (const startOption of startOptions) {
    if (!isServiceStartOption(startOption) || !startOption.cwd) {
      continue
    }

    const servicePath = path.resolve(process.cwd(), startOption.cwd)
    const envFilePath = path.join(servicePath, '.env')
    const envContent = stringifyEnv(startOption.env)

    await mkdir(servicePath, { recursive: true })
    await writeFile(envFilePath, envContent, 'utf8')

    logger.log(`Wrote ${envFilePath}`)
    written += 1
  }

  logger.info(`\nGenerated ${written} service .env file(s).`)
}

/**
 * Asks for explicit confirmation before overwriting service .env files.
 */
async function confirmBeforeWriting(
  startOptions: StartOptions[]
): Promise<void> {
  const serviceEnvTargets = startOptions
    .filter(option => isServiceStartOption(option) && option.cwd)
    .map(option => path.resolve(process.cwd(), option.cwd ?? '', '.env'))

  if (serviceEnvTargets.length === 0) {
    logger.warn('No service target detected, no .env file will be written.')
    return
  }

  output.write('This will write/overwrite these .env files:\n')
  for (const target of serviceEnvTargets) {
    output.write(`- ${target}\n`)
  }

  if (!process.stdin.isTTY) {
    throw new Error(
      'Confirmation required before writing .env files (non-interactive mode).'
    )
  }

  const rl = createInterface({ input, output })
  try {
    const answer = (await rl.question('\nContinue? [y/N] '))
      .trim()
      .toLowerCase()
    if (answer !== 'y' && answer !== 'yes') {
      throw new Error('Aborted by user. .env files were not written.')
    }
  } finally {
    rl.close()
  }
}

async function main() {
  const args = new ArgumentsHelper().parse()
  const { preset, startOptions } = await generateStartOptions(args)

  logger.info(
    'Writing service .env files for preset "%s" and environment "%s"...\n',
    preset.name,
    preset.platformEnvironment
  )

  await confirmBeforeWriting(startOptions)
  await writeEnvFilesFromStartOptions(startOptions)
}

void main().catch(async (error: unknown) => {
  await logCliError(error, 'Failed to write service .env files')
  process.exit(1)
})
