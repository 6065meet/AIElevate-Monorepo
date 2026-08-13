/**
 * Wrapper for `pm2 status`.
 *
 * Why this script exists:
 * - Print the currently generated preset/env from `dist/ecosystem.config.js` first.
 * - Make stack status output immediately clear before the PM2 table.
 */

import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Preset } from './types'

const ecosystemConfigPath = join(process.cwd(), 'dist', 'ecosystem.config.js')

type ParsedPresetEnv = {
  preset: string
  env: string
}

/**
 * Reads the generated PM2 ecosystem config file content.
 */
function readEcosystemConfigContent(): string | undefined {
  try {
    return readFileSync(ecosystemConfigPath, 'utf8')
  } catch {
    return undefined
  }
}

/**
 * Extracts the "Preset/Env" comment line from ecosystem config content.
 */
function readPresetEnvLabel(content?: string): string | undefined {
  if (!content) {
    return undefined
  }

  const match = content.match(/\*\s*Preset\/Env:\s*(.+)\s*$/m)
  return match?.[0]?.replace(/^\*\s*/, '').trim()
}

/**
 * Parses "Preset/Env: preset/env" into separate preset and env labels.
 */
function parsePresetEnv(label?: string): ParsedPresetEnv {
  if (!label?.startsWith('Preset/Env:')) {
    return {
      preset: 'unavailable (run `npm run stack:build` first)',
      env: 'unavailable'
    }
  }

  const value = label.replace('Preset/Env:', '').trim()
  const [preset, env] = value.split('/')

  return {
    preset: preset?.trim() || 'unavailable',
    env: env?.trim() || 'unavailable'
  }
}

/**
 * Loads a preset module by preset name from src/presets.
 */
async function loadPresetConfiguration(
  presetName: string
): Promise<Preset | undefined> {
  try {
    const presetFilePath = resolve(
      process.cwd(),
      'src',
      'presets',
      `${presetName}.ts`
    )
    const module = await import(pathToFileURL(presetFilePath).href)
    return module.default as Preset
  } catch {
    return undefined
  }
}

type ServicePort = {
  name: string
  port: string
  debugPort?: string
}

type PresetServiceConfig = {
  enabled: string | false
  url: string
  debugPort?: string
}

/**
 * Converts a camelCase preset service key into a kebab-case service name.
 */
function toServiceName(presetServiceKey: string): string {
  return presetServiceKey
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/_/g, '-')
    .toLowerCase()
}

/**
 * Checks whether a preset entry represents a service with URL.
 */
function isServiceConfig(value: unknown): value is PresetServiceConfig {
  if (!value || typeof value !== 'object') {
    return false
  }

  return 'enabled' in value && 'url' in value
}

/**
 * Parses port from URL string, falling back to default protocol ports.
 */
function getPortFromUrl(url: string): string | undefined {
  try {
    const parsedUrl = new URL(url)

    if (parsedUrl.port) {
      return parsedUrl.port
    }

    if (parsedUrl.protocol === 'http:') {
      return '80'
    }

    if (parsedUrl.protocol === 'https:') {
      return '443'
    }

    return undefined
  } catch {
    return undefined
  }
}

/**
 * Reads service ports from preset URLs and debugPort fields.
 */
function getServicePortsFromPreset(preset: Preset): ServicePort[] {
  const services: ServicePort[] = []

  for (const [key, value] of Object.entries(preset)) {
    if (!key.startsWith('service') || !isServiceConfig(value)) {
      continue
    }

    if (typeof value.enabled !== 'string') {
      continue
    }

    const port = getPortFromUrl(value.url)
    if (!port) {
      continue
    }

    services.push({
      name: toServiceName(key),
      port,
      debugPort: value.debugPort
    })
  }

  return services
}

/**
 * Prints service port lines, adding debug port suffix when available.
 */
function printServicePorts(services: ServicePort[]) {
  console.log('[Service Ports]')

  if (services.length === 0) {
    console.log('- none detected')
    console.log('')
    return
  }

  for (const service of services) {
    const debugSuffix = service.debugPort
      ? ` (debug: ${service.debugPort})`
      : ''
    console.log(`- ${service.name}: ${service.port}${debugSuffix}`)
  }

  console.log('')
}

/**
 * Prints stack context and service ports, then delegates to `pm2 status`.
 */
async function main() {
  const ecosystemConfigContent = readEcosystemConfigContent()
  const { preset, env } = parsePresetEnv(
    readPresetEnvLabel(ecosystemConfigContent)
  )
  const presetConfiguration = await loadPresetConfiguration(preset)
  const servicePorts = presetConfiguration
    ? getServicePortsFromPreset(presetConfiguration)
    : []
  const bold = (value: string) => `\x1b[1m${value}\x1b[0m`

  console.log(`Current preset: ${bold(preset)}`)
  console.log(`Current env: ${bold(env)}`)
  console.log('')
  printServicePorts(servicePorts)
  console.log('[PM2 Status]')

  const pm2Command = process.platform === 'win32' ? 'pm2.cmd' : 'pm2'
  const pm2Args = ['status', 'dist/ecosystem.config.js']

  const exitCode = await new Promise<number>((resolve, reject) => {
    const child = spawn(pm2Command, pm2Args, { stdio: 'inherit' })

    child.on('error', reject)
    child.on('exit', (code, signal) => {
      if (signal) {
        process.kill(process.pid, signal)
        return
      }

      resolve(code ?? 0)
    })
  })

  process.exit(exitCode)
}

void main().catch(error => {
  console.error(error)
  process.exit(1)
})
