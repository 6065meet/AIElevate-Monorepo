import type { StartOptions } from 'pm2'
import { match } from 'ts-pattern'
import { BaseStartOptionsBuilder } from '@/src/libs/startOptionsBuilder/BaseStartOptionsBuilder'
import { pm2ProcessDefaults } from '@/src/libs/startOptionsBuilder/defaults'
import type { EnvVars, PythonServicePreset, ServiceName } from '@/src/types'
import { extractPort } from '@/src/utils/urls'

/**
 * Builds PM2 start options for Python services.
 */
export class PythonServiceStartOptionsBuilder extends BaseStartOptionsBuilder {
  /**
   * Builds PM2 start options for local or kube port-forward mode.
   */
  build(
    serviceName: ServiceName,
    pythonServicePreset: PythonServicePreset,
    envVars: EnvVars = {}
  ): StartOptions[] {
    return match(pythonServicePreset)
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
      .with({ enabled: 'local' }, preset_ => [
        {
          name: this.getShorterServiceName(serviceName),
          cwd: `../../${serviceName}`,
          script: 'poetry',
          args: this._buildPoetryDebugUvicornArgs(
            preset_.debugPort,
            extractPort(preset_.url)
          ),
          env: envVars,
          ...pm2ProcessDefaults
        }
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
