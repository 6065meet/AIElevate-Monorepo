import { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'
import type { IBaseEnvironment } from '@/src/environment/types'

/**
 * Create a environment container with optional overrides.
 */
export function createEnvironment(baseEnvironment?: Partial<IBaseEnvironment>) {
  const environmentContainer = new EnvironmentContainer(baseEnvironment)
  environmentContainer.init()

  return environmentContainer
}
