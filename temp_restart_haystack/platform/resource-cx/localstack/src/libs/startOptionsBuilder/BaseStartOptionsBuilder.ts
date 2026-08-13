import type { StartOptions } from 'pm2'
import { DockerOptionsHelper } from '@/src/libs/helpers/DockerOptionsHelper'
import { KubeClusterHelper } from '@/src/libs/helpers/KubeClusterHelper'
import type { PresetLoader } from '@/src/libs/helpers/PresetLoader'

export abstract class BaseStartOptionsBuilder {
  protected _dockerOptionsHelper: DockerOptionsHelper
  protected _kubeClusterHelper: KubeClusterHelper

  constructor(protected _presetLoader: PresetLoader) {
    this._dockerOptionsHelper = new DockerOptionsHelper()
    this._kubeClusterHelper = new KubeClusterHelper(
      this._presetLoader.platformEnvironment
    )
  }

  get emptyStartOptions() {
    return [] as StartOptions[]
  }

  /**
   * A helper method to shorten service names by removing the 'service-' prefix, if present.
   * Useful for pm2 logs.
   */
  getShorterServiceName(serviceName: string) {
    return serviceName.replace('service-', '')
  }
}
