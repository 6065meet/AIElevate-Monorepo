/**
 * Wrapper for `pm2 status`.
 *
 * Why this script exists:
 * - Print the currently generated preset/env from `dist/ecosystem.config.js` first.
 * - Make stack status output immediately clear before the PM2 table.
 */

import { spawn } from 'node:child_process'
import {
  readEcosystemConfigContent,
  tryLoadSelectedEcosystemDefinition
} from '@/src/utils/ecosystemDefinition'
import {
  buildServicePortMetadata,
  type EcosystemApp,
  type EcosystemPortsMetadata
} from '@/src/utils/ecosystemPorts'
import { parseOnlySelection } from '@/src/utils/ecosystemSelection'

type ParsedPresetEnv = {
  preset: string
  env: string
}

type ServicePort = {
  name: string
  port: string
  debugPort?: string
  extraPorts?: Array<{ label: string; port: string }>
}

type ServicePortRow = {
  Service: string
  Port: string
  URL: string
  Debug: string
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
 * Reads service ports from generated metadata.
 */
function getServicePortsFromMetadata(
  metadata: EcosystemPortsMetadata
): ServicePort[] {
  return Object.entries(metadata)
    .map(([name, value]) => ({
      name,
      port: value.port,
      debugPort: value.debugPort,
      extraPorts: value.extraPorts
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * Reads service ports from generated PM2 ecosystem apps.
 */
function getServicePortsFromEcosystem(apps: EcosystemApp[]): ServicePort[] {
  const services: ServicePort[] = []

  for (const app of apps) {
    const appName = app.name ?? 'unknown-app'
    const appMetadata = buildServicePortMetadata(app)
    if (!appMetadata) {
      continue
    }

    services.push({
      name: appName,
      port: appMetadata.port,
      debugPort: appMetadata.debugPort,
      extraPorts: appMetadata.extraPorts
    })
  }

  return services.sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * Formats a localhost URL for a detected service port.
 */
function toLocalhostUrl(port: string): string {
  return `http://localhost:${port}`
}

/**
 * Returns the display name used in the service ports table.
 */
function formatServiceName(name: string): string {
  return name.endsWith('-lb') ? `${name.replace(/-lb$/, '')} (lb)` : name
}

/**
 * Builds table rows for detected service ports.
 */
function buildServicePortRows(services: ServicePort[]): ServicePortRow[] {
  return services.flatMap(service => [
    {
      Service: formatServiceName(service.name),
      Port: service.port,
      URL: toLocalhostUrl(service.port),
      Debug: service.debugPort ?? ''
    },
    ...(service.extraPorts ?? []).map(extraPort => ({
      Service: extraPort.label,
      Port: extraPort.port,
      URL: toLocalhostUrl(extraPort.port),
      Debug: ''
    }))
  ])
}

/**
 * Prints a PM2-style table while keeping raw localhost URLs linkable in IDEs.
 */
function printTable(rows: ServicePortRow[]) {
  const headers: Array<keyof ServicePortRow> = [
    'Service',
    'Port',
    'URL',
    'Debug'
  ]
  const columnWidths = Object.fromEntries(
    headers.map(header => [
      header,
      Math.max(
        header.length,
        ...rows.map(row => String(row[header] ?? '').length)
      )
    ])
  ) as Record<keyof ServicePortRow, number>

  const formatRow = (row: Record<keyof ServicePortRow, string>) =>
    `│ ${headers.map(header => row[header].padEnd(columnWidths[header])).join(' │ ')} │`
  const border = (left: string, middle: string, right: string) =>
    `${left}${headers.map(header => '─'.repeat(columnWidths[header] + 2)).join(middle)}${right}`

  console.log(border('┌', '┬', '┐'))
  console.log(
    formatRow(
      Object.fromEntries(
        headers.map(header => [header, header])
      ) as ServicePortRow
    )
  )
  console.log(border('├', '┼', '┤'))

  for (const row of rows) {
    console.log(formatRow(row))
  }

  console.log(border('└', '┴', '┘'))
}

/**
 * Prints service port table, adding link-formatted localhost URLs.
 */
function printServicePorts(services: ServicePort[]) {
  console.log('[Service Ports]')

  if (services.length === 0) {
    console.log('- none detected')
    console.log('')
    return
  }

  printTable(buildServicePortRows(services))

  console.log('')
}

/**
 * Prints stack context and service ports, then delegates to `pm2 status`.
 */
async function main() {
  const { selectedAppNames } = parseOnlySelection(process.argv.slice(2))
  const ecosystemConfigContent = readEcosystemConfigContent()
  const { preset, env } = parsePresetEnv(
    readPresetEnvLabel(ecosystemConfigContent)
  )
  const ecosystemDefinition =
    tryLoadSelectedEcosystemDefinition(selectedAppNames)
  const servicePorts = ecosystemDefinition?.ports
    ? getServicePortsFromMetadata(ecosystemDefinition.ports)
    : getServicePortsFromEcosystem(ecosystemDefinition?.apps ?? [])
  const bold = (value: string) => `\x1b[1m${value}\x1b[0m`

  console.log(`Current preset: ${bold(preset)}`)
  console.log(`Current env: ${bold(env)}`)
  if (selectedAppNames && selectedAppNames.length > 0) {
    console.log(`Selected apps: ${bold(selectedAppNames.join(', '))}`)
  }
  console.log('')
  printServicePorts(servicePorts)
  console.log('[PM2 Status]')

  const pm2Command = process.platform === 'win32' ? 'pm2.cmd' : 'pm2'
  const pm2Args = ['status', 'dist/ecosystem.config.js']

  if (selectedAppNames && selectedAppNames.length > 0) {
    pm2Args.push('--only', selectedAppNames.join(','))
  }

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
