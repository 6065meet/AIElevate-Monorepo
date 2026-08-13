import { spawn } from 'node:child_process'
import { loadEcosystemDefinition } from '@/src/utils/ecosystemDefinition'
import { resolveLogAppNames } from '@/src/utils/logSelection'

const pm2Command = process.platform === 'win32' ? 'pm2.cmd' : 'pm2'

/**
 * Tails PM2 logs, accepting generated app names and full service names.
 */
async function main(): Promise<void> {
  const requestedName = process.argv.slice(2)[0]
  const appNames = requestedName
    ? resolveLogAppNames(loadEcosystemDefinition().apps, requestedName)
    : undefined
  const args = ['logs', ...(appNames ?? []), '--lines', '100']

  await new Promise<void>((resolve, reject) => {
    const child = spawn(pm2Command, args, { stdio: 'inherit' })

    child.on('error', reject)
    child.on('exit', (code, signal) => {
      if (signal) {
        process.kill(process.pid, signal)
        return
      }

      if (code && code !== 0) {
        reject(new Error(`pm2 logs exited with code ${code}`))
        return
      }

      resolve()
    })
  })
}

void main().catch(error => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
})
