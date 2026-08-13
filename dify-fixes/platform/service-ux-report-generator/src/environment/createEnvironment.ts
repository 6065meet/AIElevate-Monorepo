import { type Config, createConfiguration } from './config'
// dotenv is now loaded in index.ts at the very beginning

export interface Environment {
  config: Config
}

/**
 * Create the environment for the app.
 */
export function createEnvironment(): Environment {
  const config = createConfiguration()

  return {
    config
  }
}
