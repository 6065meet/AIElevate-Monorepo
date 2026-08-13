import { ZodError } from 'zod'
import { logger } from '@/src/utils/logger'
import { MissingRequiredArgumentsError } from './ArgumentsHelper'
import { PresetLoader } from './PresetLoader'

/**
 * Keeps localstack CLI failures consistent across build/start/write commands.
 */
export async function logCliError(
  error: unknown,
  contextMessage?: string
): Promise<void> {
  if (contextMessage) {
    logger.error(contextMessage)
  }

  if (error instanceof MissingRequiredArgumentsError) {
    logger.error(error.message)
    logger.info(await PresetLoader.getAvailablePresetHelp())
    return
  }

  if (error instanceof ZodError) {
    for (const issue of error.issues) {
      logger.error(issue.message)
    }

    return
  }

  logger.error(error instanceof Error ? error.message : String(error))

  if (error instanceof Error) {
    logger.debug(`\nStack trace:\n${error.stack ?? 'N/A'}`)
  }
}
