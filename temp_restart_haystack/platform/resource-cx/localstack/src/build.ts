import { mkdir, rename, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { stdin as input, stdout as output } from 'node:process'
import { createInterface } from 'node:readline/promises'
import type { StartOptions } from 'pm2'
import { ZodError } from 'zod'
import { serviceAiConnectionManagerEnvVars } from './libs/envVars/serviceAiConnectionManager'
import { getServiceAiDataEnvVars } from './libs/envVars/serviceAiData'
import { getServiceAiGatewayEnvVars } from './libs/envVars/serviceAiGateway'
import { serviceAiLlmEnvVars } from './libs/envVars/serviceAiLlm'
import { serviceAiWorkflowEnvVars } from './libs/envVars/serviceAiWorkflow'
import { getServiceUxApiWebappEnvVars } from './libs/envVars/serviceUxApiWebapp'
import { getServiceUxClientWebappEnvVars } from './libs/envVars/serviceUxClientWebapp'
import { getServiceUxReportGeneratorEnvVars } from './libs/envVars/serviceUxReportGenerator'
import { ArgumentsHelper } from './libs/helpers/ArgumentsHelper'
import { KubeClusterHelper } from './libs/helpers/KubeClusterHelper'
import { PresetLoader } from './libs/helpers/PresetLoader'
import { ElasticSearchStartOptionsBuilder } from './libs/startOptionsBuilder/ElasticSearchStartOptionsBuilder'
import { NodeJsServiceStartOptionsBuilder } from './libs/startOptionsBuilder/NodeJsServiceStartOptionsBuilder'
import { PythonServiceStartOptionsBuilder } from './libs/startOptionsBuilder/PythonServiceStartOptionsBuilder'
import { RedisStartOptionsBuilder } from './libs/startOptionsBuilder/RedisStartOptionsBuilder'
import type { Arguments } from './types'
import { findServiceEnvFiles, toRepoRelative } from './utils/envFiles'
import { logger } from './utils/logger'

/**
 * Warns the user about existing `.env` files in service directories.
 */
async function warnAboutEnvFilesIfAny(): Promise<void> {
  const { repoRoot, files } = await findServiceEnvFiles(process.cwd())

  if (files.length === 0) {
    return
  }

  const warningMessage =
    ".env files found! It's recommended to clean them up before continuing as they can conflict with the generated PM2 environment.\n" +
    'Hit [c] to continue or [r] to rename all found .env files to .env.backup.'

  logger.warn(`Found ${files.length} .env file(s) under service-* directories.`)
  output.write('Discovered files:\n')
  for (const filePath of files) {
    output.write(`- ${toRepoRelative(filePath, repoRoot)}\n`)
  }

  if (!process.stdin.isTTY) {
    throw new Error(`${warningMessage} (non-interactive mode)`)
  }

  const rl = createInterface({ input, output })
  try {
    while (true) {
      const answer = (await rl.question(`\n${warningMessage}\n> `))
        .trim()
        .toLowerCase()

      if (answer === 'c') {
        return
      }

      if (answer === 'r') {
        let renamed = 0
        let skipped = 0

        for (const filePath of files) {
          const backupPath = path.join(path.dirname(filePath), '.env.backup')

          try {
            await stat(backupPath)
            output.write(
              `Skipped (backup exists): ${toRepoRelative(backupPath, repoRoot)}\n`
            )
            skipped += 1
          } catch {
            await rename(filePath, backupPath)
            output.write(
              `Renamed: ${toRepoRelative(filePath, repoRoot)} -> ${toRepoRelative(backupPath, repoRoot)}\n`
            )
            renamed += 1
          }
        }

        output.write(`Done. Renamed: ${renamed}, Skipped: ${skipped}.\n`)
        return
      }

      output.write(
        'Aborted. Type [c] to continue or [r] to rename found .env files.\n'
      )
      process.exit(1)
    }
  } finally {
    rl.close()
  }
}

/**
 * Main helper function to build PM2 ecosystem configuration.
 */
export async function buildPm2StartOptions(args: Arguments) {
  const preset = await PresetLoader.create(args)
  const kube = new KubeClusterHelper(preset.platformEnvironment)

  logger.info(
    'Building PM2 ecosystem configuration for preset "%s" and environment "%s"...\n',
    preset.name,
    preset.platformEnvironment
  )

  const startOptions: StartOptions[] = [
    ...new ElasticSearchStartOptionsBuilder(preset).build(),
    ...new RedisStartOptionsBuilder(preset).build(),

    /**
     * CX Services
     */

    ...new NodeJsServiceStartOptionsBuilder(preset).build(
      'service-ux-client-webapp',
      preset.getValue('serviceUxClientWebapp'),
      await getServiceUxClientWebappEnvVars(preset, kube)
    ),
    ...new NodeJsServiceStartOptionsBuilder(preset).build(
      'service-ux-api-webapp',
      preset.getValue('serviceUxApiWebapp'),
      await getServiceUxApiWebappEnvVars(preset, kube)
    ),
    ...new NodeJsServiceStartOptionsBuilder(preset).build(
      'service-ux-report-generator',
      preset.getValue('serviceUxReportGenerator'),
      await getServiceUxReportGeneratorEnvVars(preset)
    ),

    /**
     * AI Services
     */

    ...new PythonServiceStartOptionsBuilder(preset).build(
      'service-ai-gateway',
      preset.getValue('serviceAiGateway'),
      await getServiceAiGatewayEnvVars(preset)
    ),
    ...new PythonServiceStartOptionsBuilder(preset).build(
      'service-ai-data',
      preset.getValue('serviceAiData'),
      await getServiceAiDataEnvVars(preset, kube)
    ),
    ...new PythonServiceStartOptionsBuilder(preset).build(
      'service-ai-connection-manager',
      preset.getValue('serviceAiConnectionManager'),
      await serviceAiConnectionManagerEnvVars(preset, kube)
    ),
    ...new PythonServiceStartOptionsBuilder(preset).build(
      'service-ai-workflow',
      preset.getValue('serviceAiWorkflow'),
      await serviceAiWorkflowEnvVars(preset)
    ),
    ...new PythonServiceStartOptionsBuilder(preset).build(
      'service-ai-llm',
      preset.getValue('serviceAiLlm'),
      await serviceAiLlmEnvVars(preset, kube)
    )
  ]

  await _writeEcosystemConfigFile(startOptions, preset)
}

/**
 * Writes PM2 ecosystem configuration file with the given start options.
 */
async function _writeEcosystemConfigFile(
  startOptions: StartOptions[],
  preset: PresetLoader
) {
  const targetFilePath = path.resolve(
    process.cwd(),
    'dist',
    'ecosystem.config.js'
  )
  const generatedAt = new Date().toISOString()
  const content = `/**\n * AUTO-GENERATED FILE - DO NOT EDIT MANUALLY\n * Preset/Env: ${preset.name}/${preset.platformEnvironment}\n * Generated at: ${generatedAt}\n */\nmodule.exports = ${JSON.stringify({ apps: startOptions }, null, 2)}\n`

  await mkdir(path.dirname(targetFilePath), { recursive: true })
  await writeFile(targetFilePath, content, 'utf-8')

  logger.log(`\nGenerated PM2 ecosystem config at ${targetFilePath}`)
}

/**
 * Main function.
 */
async function main() {
  await warnAboutEnvFilesIfAny()

  const args = new ArgumentsHelper().parse()

  await buildPm2StartOptions(args)

  logger.info('\nStart localstack with "npm run stack:start" command.')
}

void main().catch((error: unknown) => {
  logger.error('Failed to generate PM2 ecosystem config')

  if (error instanceof ZodError) {
    for (const issue of error.issues) {
      logger.error(issue.message)
    }

    process.exit(1)
  }

  logger.error(error instanceof Error ? error.message : String(error))

  if (error instanceof Error) {
    logger.debug(`\nStack trace:\n${error.stack ?? 'N/A'}`)
  }

  process.exit(1)
})
