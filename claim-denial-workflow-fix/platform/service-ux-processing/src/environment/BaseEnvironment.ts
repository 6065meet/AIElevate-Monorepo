import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'

/**
 * Base class for environment-aware classes.
 */
export class BaseEnvironment {
  protected environmentContainer: EnvironmentContainer

  constructor(environmentContainer: EnvironmentContainer) {
    this.environmentContainer = environmentContainer
  }

  /**
   * Returns the full environment including request-specific data.
   */
  get environment() {
    return this.environmentContainer.getEnvironment()
  }

  /**
   * Shortcut to access to the logger.
   */
  get logger() {
    return this.environment.logger
  }

  /**
   * Shortcut to access the app configuration.
   */
  get appConfig() {
    return this.environment.appConfig
  }
}
