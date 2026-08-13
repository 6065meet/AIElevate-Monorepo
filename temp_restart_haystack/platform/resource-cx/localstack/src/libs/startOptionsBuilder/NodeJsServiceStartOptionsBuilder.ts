import type { StartOptions } from 'pm2'
import { match } from 'ts-pattern'
import { BaseStartOptionsBuilder } from '@/src/libs/startOptionsBuilder/BaseStartOptionsBuilder'
import { pm2ProcessDefaults } from '@/src/libs/startOptionsBuilder/defaults'
import type { EnvVars, NodeServicePreset, ServiceName } from '@/src/types'
import { extractPort } from '@/src/utils/urls'

/**
 * Builds PM2 start options for Node.js services.
 */
export class NodeJsServiceStartOptionsBuilder extends BaseStartOptionsBuilder {
  /**
   * Builds PM2 start options for local or kube port-forward mode.
   */
  build(
    serviceName: ServiceName,
    nodeServicePreset: NodeServicePreset,
    envVars: EnvVars = {}
  ): StartOptions[] {
    return match(nodeServicePreset)
      .with({ enabled: false }, () => this.emptyStartOptions)
      .with({ enabled: 'kubePortForward' }, preset_ => [
        {
          name: this.getShorterServiceName(serviceName),
          cwd: `../../${serviceName}`,
          script: 'kubectl',
          args: this._kubeClusterHelper.buildKubePortForwardArgs(
            serviceName,
            extractPort(preset_.url)
          ),
          env: envVars,
          ...pm2ProcessDefaults
        }
      ])
      .with({ enabled: 'local' }, () => [
        {
          name: this.getShorterServiceName(serviceName),
          cwd: `../../${serviceName}`,
          script: 'npm',
          args: ['run', 'dev'],
          env: envVars,
          ...pm2ProcessDefaults
        }
      ])
      .exhaustive()
  }
}
