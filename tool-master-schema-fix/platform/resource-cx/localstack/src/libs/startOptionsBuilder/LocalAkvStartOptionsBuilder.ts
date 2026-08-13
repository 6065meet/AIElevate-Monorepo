import type { StartOptions } from 'pm2'
import { match } from 'ts-pattern'
import { BaseStartOptionsBuilder } from '@/src/libs/startOptionsBuilder/BaseStartOptionsBuilder'
import { pm2ProcessDefaults } from '@/src/libs/startOptionsBuilder/defaults'
import type { EnvVars, LocalAkvPreset } from '@/src/types'

/**
 * Builds PM2 start options for the localakv service.
 */
export class LocalAkvStartOptionsBuilder extends BaseStartOptionsBuilder {
  /**
   * Builds PM2 start options for localakv in local mode only.
   */
  build(localAkvPreset: LocalAkvPreset, envVars: EnvVars = {}): StartOptions[] {
    return match(localAkvPreset)
      .with({ enabled: false }, () => this.emptyStartOptions)
      .with({ enabled: 'local' }, preset_ => [
        {
          name: 'localakv',
          cwd: '../localakv',
          ...this.wrapCommandWithWaitFor(preset_.waitFor, [
            'npm',
            'run',
            'start'
          ]),
          env: {
            ...envVars,
            ...preset_.envVars,
            ...this.getCustomEnvVars('localakv')
          },
          ...pm2ProcessDefaults
        }
      ])
      .exhaustive()
  }
}
