import type { AppConfig } from '@/src/config'
import type { FetchClientInstance } from '@/src/lib/FetchClient/types'
import type { createLogger } from '@/src/lib/logger'
import type { DataService } from '@/src/services/DataService'

/**
 * Base environment without request-specific data.
 */
export interface IBaseEnvironment {
  appConfig: AppConfig
  logger: ReturnType<typeof createLogger>
  fetchClient: FetchClientInstance

  // Services
  dataService: DataService
}

/**
 * Full environment.
 */
export interface IEnvironment extends IBaseEnvironment {}
