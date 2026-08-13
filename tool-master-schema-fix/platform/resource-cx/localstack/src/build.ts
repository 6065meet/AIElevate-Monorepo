import { runBuildWorkflow } from './libs/buildWorkflow'
import { ArgumentsHelper } from './libs/helpers/ArgumentsHelper'
import { logCliError } from './libs/helpers/cliErrors'
import { logger } from './utils/logger'

/**
 * Main function.
 */
async function main() {
  const args = new ArgumentsHelper().parse()

  await runBuildWorkflow(args)

  logger.info('\nStart localstack with "npm run stack:start" command.')
}

void main().catch(async (error: unknown) => {
  await logCliError(error, 'Failed to generate PM2 ecosystem config')
  process.exit(1)
})
