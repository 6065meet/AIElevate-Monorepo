type Pm2LikeApp = {
  script?: string
  args?: string | string[]
}

export type CommandExecutionResult = {
  code: number | null
  signal: NodeJS.Signals | null
  stdout: string
  stderr: string
}

export type CommandExecutor = (
  command: string,
  args: string[]
) => Promise<CommandExecutionResult>

/**
 * Extracts Docker Compose file paths referenced by generated PM2 app commands.
 */
export function extractComposeFilesFromApps(apps: Pm2LikeApp[]): string[] {
  const composeFiles = new Set<string>()

  for (const app of apps) {
    const commandText = [
      app.script,
      ...(Array.isArray(app.args) ? app.args : [app.args])
    ]
      .filter(
        (value): value is string =>
          typeof value === 'string' && value.length > 0
      )
      .join('\n')

    for (const match of commandText.matchAll(
      /docker compose -f\s+([^\s"']+|"[^"]+"|'[^']+')/g
    )) {
      const rawPath = match[1]
      const normalizedPath = rawPath.replace(/^['"]|['"]$/g, '')
      composeFiles.add(normalizedPath)
    }
  }

  return [...composeFiles].sort((left, right) => left.localeCompare(right))
}

/**
 * Returns only compose files whose projects currently have running services.
 */
export async function detectRunningComposeFiles(
  composeFiles: string[],
  execute: CommandExecutor
): Promise<string[]> {
  const runningComposeFiles: string[] = []

  for (const composeFile of composeFiles) {
    const result = await execute('docker', [
      'compose',
      '-f',
      composeFile,
      'ps',
      '--status',
      'running',
      '--services'
    ])

    if (result.signal) {
      throw new Error(
        `Docker Compose inspection was interrupted for ${composeFile} by signal ${result.signal}.`
      )
    }

    if (result.code !== 0) {
      const details = result.stderr.trim() || result.stdout.trim()
      throw new Error(
        `Failed to inspect Docker Compose resources for ${composeFile}.${details ? `\n${details}` : ''}`
      )
    }

    if (result.stdout.trim().length > 0) {
      runningComposeFiles.push(composeFile)
    }
  }

  return runningComposeFiles
}
