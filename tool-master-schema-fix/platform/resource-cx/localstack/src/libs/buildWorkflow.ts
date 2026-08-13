import { rename, rm } from 'node:fs/promises'
import path from 'node:path'
import { stdin as input, stdout as output } from 'node:process'
import { createInterface } from 'node:readline/promises'
import type { Arguments } from '@/src/types'
import { findServiceEnvFiles, toRepoRelative } from '@/src/utils/envFiles'
import { logger } from '@/src/utils/logger'
import { buildPm2StartOptions } from './pm2EcosystemBuilder'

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

        for (const filePath of files) {
          const backupPath = path.join(path.dirname(filePath), '.env.backup')

          await rm(backupPath, { force: true })
          await rename(filePath, backupPath)
          output.write(
            `Renamed: ${toRepoRelative(filePath, repoRoot)} -> ${toRepoRelative(backupPath, repoRoot)}\n`
          )
          renamed += 1
        }

        output.write(`Done. Renamed: ${renamed}.\n`)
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
 * Runs the standard localstack build workflow before startup or standalone build.
 */
export async function runBuildWorkflow(args: Arguments): Promise<void> {
  await warnAboutEnvFilesIfAny()
  await buildPm2StartOptions(args)
}
