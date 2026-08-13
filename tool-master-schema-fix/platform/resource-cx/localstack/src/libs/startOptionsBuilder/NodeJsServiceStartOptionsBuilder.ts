import type { StartOptions } from 'pm2'
import { match } from 'ts-pattern'
import { BaseStartOptionsBuilder } from '@/src/libs/startOptionsBuilder/BaseStartOptionsBuilder'
import { pm2ProcessDefaults } from '@/src/libs/startOptionsBuilder/defaults'
import type {
  EnvVars,
  NodeServicePreset,
  NodeServiceProcessOptions,
  NonLocalAkvServiceName
} from '@/src/types'
import { extractPort } from '@/src/utils/urls'

/**
 * Builds PM2 start options for Node.js services.
 */
export class NodeJsServiceStartOptionsBuilder extends BaseStartOptionsBuilder {
  /**
   * Builds PM2 start options for local or kube port-forward mode.
   */
  build(
    serviceName: NonLocalAkvServiceName,
    nodeServicePreset: NodeServicePreset,
    envVars: EnvVars = {},
    processOptions: NodeServiceProcessOptions = {}
  ): StartOptions[] {
    const effectiveProcessOptions = this.mergeProcessOptions(
      nodeServicePreset,
      processOptions
    )
    const serviceCwd = effectiveProcessOptions.cwd ?? `../../${serviceName}`
    const customEnvVars = this.getCustomEnvVars(serviceName)

    return match(nodeServicePreset)
      .with({ enabled: false }, () => this.emptyStartOptions)
      .with({ enabled: 'kubePortForward' }, preset_ => [
        {
          name: this.getShorterServiceName(serviceName),
          cwd: serviceCwd,
          script: 'kubectl',
          args: this._kubeClusterHelper.buildKubePortForwardArgs(
            serviceName,
            extractPort(preset_.url)
          ),
          env: {
            ...envVars,
            ...preset_.envVars,
            ...this.getCustomEnvVars(serviceName)
          },
          ...pm2ProcessDefaults
        }
      ])
      .with({ enabled: 'local' }, preset_ => [
        ...(() => {
          const replicaCount = this.getReplicaCount(preset_.replicas)
          const baseServicePort = extractPort(preset_.url)
          const sanitizedCustomEnvVars = this.sanitizeReplicaEnvOverrides(
            serviceName,
            customEnvVars,
            replicaCount
          )

          return Array.from({ length: replicaCount }).map((_, replicaIndex) => {
            const { servicePort } = this.getReplicaPortAllocation(
              baseServicePort,
              replicaIndex,
              replicaCount
            )
            const replicaProcessOptions = this.resolveReplicaProcessOptions(
              nodeServicePreset,
              servicePort,
              undefined,
              processOptions
            )
            this.warnIfReplicaArgsPortMismatch(
              this.getShorterServiceName(serviceName),
              replicaProcessOptions.args,
              servicePort
            )

            const startCommand = this.wrapCommandWithWaitFor(preset_.waitFor, [
              'npm',
              ...(replicaProcessOptions.args ??
                (preset_.debugBrk ? ['run', 'dev:brk'] : ['run', 'dev']))
            ])

            return {
              name: this.getReplicaProcessName(
                this.getShorterServiceName(serviceName),
                replicaIndex,
                replicaCount
              ),
              cwd: replicaProcessOptions.cwd ?? serviceCwd,
              script: startCommand.script,
              args: startCommand.args,
              env: {
                ...envVars,
                ...preset_.envVars,
                PORT: servicePort,
                ...sanitizedCustomEnvVars
              },
              ...pm2ProcessDefaults
            }
          })
        })()
      ])
      .exhaustive()
  }
}
