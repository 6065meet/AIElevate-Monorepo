import type { StartOptions } from 'pm2'
import { match } from 'ts-pattern'
import { BaseStartOptionsBuilder } from '@/src/libs/startOptionsBuilder/BaseStartOptionsBuilder'
import { pm2ProcessDefaults } from '@/src/libs/startOptionsBuilder/defaults'
import type {
  EnvVars,
  NonLocalAkvServiceName,
  PythonServicePreset,
  PythonServiceProcessOptions
} from '@/src/types'
import { extractPort } from '@/src/utils/urls'

/**
 * Builds PM2 start options for Python services.
 */
export class PythonServiceStartOptionsBuilder extends BaseStartOptionsBuilder {
  /**
   * Builds PM2 start options for local or kube port-forward mode.
   */
  build(
    serviceName: NonLocalAkvServiceName,
    pythonServicePreset: PythonServicePreset,
    envVars: EnvVars = {},
    processOptions: PythonServiceProcessOptions = {}
  ): StartOptions[] {
    const effectiveProcessOptions = this.mergeProcessOptions(
      pythonServicePreset,
      processOptions
    )
    const serviceCwd = effectiveProcessOptions.cwd ?? `../../${serviceName}`
    const customEnvVars = this.getCustomEnvVars(serviceName)

    return match(pythonServicePreset)
      .with({ enabled: false }, () => this.emptyStartOptions)
      .with({ enabled: 'kubePortForward' }, preset_ => [
        {
          name: this.getShorterServiceName(serviceName),
          cwd: serviceCwd,
          script: 'kubectl',
          args:
            effectiveProcessOptions.args ??
            this._kubeClusterHelper.buildKubePortForwardArgs(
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
            const { servicePort, debugPort } = this.getReplicaPortAllocation(
              baseServicePort,
              replicaIndex,
              replicaCount,
              preset_.debugPort
            )
            const resolvedDebugPort = debugPort ?? preset_.debugPort
            const replicaProcessOptions = this.resolveReplicaProcessOptions(
              pythonServicePreset,
              servicePort,
              resolvedDebugPort,
              processOptions
            )
            this.warnIfReplicaArgsPortMismatch(
              this.getShorterServiceName(serviceName),
              replicaProcessOptions.args,
              servicePort,
              resolvedDebugPort
            )

            const startCommand = this.wrapCommandWithWaitFor(preset_.waitFor, [
              'poetry',
              ...(replicaProcessOptions.args ??
                this._buildPoetryDebugUvicornArgs(
                  resolvedDebugPort,
                  servicePort
                ))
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
                DEBUG_PORT: resolvedDebugPort,
                ...sanitizedCustomEnvVars
              },
              ...pm2ProcessDefaults
            }
          })
        })()
      ])
      .exhaustive()
  }

  /**
   * Returns the command arguments to start a Python service with Poetry and Uvicorn in debug mode.
   */
  _buildPoetryDebugUvicornArgs(
    debugPort: string,
    servicePort: string
  ): string[] {
    return [
      'run',
      'python',
      '-m',
      'debugpy',
      '--listen',
      `0.0.0.0:${debugPort}`,
      '-m',
      'uvicorn',
      'app.main:app',
      '--reload',
      '--port',
      servicePort
    ]
  }
}
