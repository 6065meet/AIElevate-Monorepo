import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { StartOptions } from 'pm2'
import type { Arguments } from '@/src/types'
import { buildEcosystemPortsMetadata } from '@/src/utils/ecosystemPorts'
import { logger } from '@/src/utils/logger'
import { generateStartOptions } from './startOptions'

/**
 * Builds and writes the PM2 ecosystem config for the selected preset and environment.
 */
export async function buildPm2StartOptions(args: Arguments): Promise<void> {
  const { preset, startOptions } = await generateStartOptions(args)

  logger.info(
    'Building PM2 ecosystem configuration for preset "%s" and environment "%s"...\n',
    preset.name,
    preset.platformEnvironment
  )

  await writePm2EcosystemConfig(startOptions, preset)
}

/**
 * Writes the generated PM2 ecosystem config to the dist directory.
 */
async function writePm2EcosystemConfig(
  startOptions: StartOptions[],
  preset: { name: string; platformEnvironment: string }
): Promise<void> {
  const targetFilePath = path.resolve(
    process.cwd(),
    'dist',
    'ecosystem.config.js'
  )
  const generatedAt = new Date().toISOString()
  const ports = buildEcosystemPortsMetadata(startOptions)
  const content = `/**\n * AUTO-GENERATED FILE - DO NOT EDIT MANUALLY\n * Preset/Env: ${preset.name}/${preset.platformEnvironment}\n * Generated at: ${generatedAt}\n */\nmodule.exports = ${JSON.stringify({ apps: startOptions, ports }, null, 2)}\n`

  await mkdir(path.dirname(targetFilePath), { recursive: true })
  await writeFile(targetFilePath, content, 'utf-8')

  logger.log(`\nGenerated PM2 ecosystem config at ${targetFilePath}`)
}
