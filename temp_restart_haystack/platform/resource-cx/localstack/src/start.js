const { spawn } = require('node:child_process')

/**
 * Launcher for `stack:build:start`.
 *
 * Used for:
 * - Forward CLI args to `stack:build` reliably.
 * - Start `stack:start` only when build succeeds (non-zero build exit stops here).
 * - Keep start process attached and forward termination signals.
 */

const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const forwardedArgs = process.argv.slice(2)

function runNpm(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(npmCommand, args, {
      stdio: 'inherit'
    })

    child.on('error', reject)
    child.on('exit', (code, signal) => resolve({ code, signal }))
  })
}

async function main() {
  const buildResult = await runNpm(['run', 'stack:build', '--', ...forwardedArgs])

  if (buildResult.signal) {
    process.kill(process.pid, buildResult.signal)
    return
  }

  if (buildResult.code !== 0) {
    process.exit(buildResult.code ?? 1)
    return
  }

  const startChild = spawn(npmCommand, ['run', 'stack:start'], {
    stdio: 'inherit'
  })

  const forwardSignal = signal => {
    if (!startChild.killed) {
      startChild.kill(signal)
    }
  }

  process.on('SIGINT', () => forwardSignal('SIGINT'))
  process.on('SIGTERM', () => forwardSignal('SIGTERM'))
  process.on('SIGHUP', () => forwardSignal('SIGHUP'))

  startChild.on('error', error => {
    console.error(error)
    process.exit(1)
  })

  startChild.on('exit', (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal)
      return
    }

    process.exit(code ?? 0)
  })
}

void main().catch(error => {
  console.error(error)
  process.exit(1)
})
