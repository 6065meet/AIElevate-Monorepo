import { match } from 'ts-pattern'
import { BaseStartOptionsBuilder } from '@/src/libs/startOptionsBuilder/BaseStartOptionsBuilder'
import { pm2ProcessDefaults } from '@/src/libs/startOptionsBuilder/defaults'

/**
 * Build Redis PM2 start options.
 */
export class RedisStartOptionsBuilder extends BaseStartOptionsBuilder {
  build() {
    return match(this._presetLoader.getValue('redis'))
      .with({ enabled: false }, () => this.emptyStartOptions)
      .with({ enabled: 'localDocker' }, () => [
        {
          name: 'platform-redis',
          cwd: process.cwd(),
          script: 'docker',
          args: ['start', '-a', 'platform-redis'],
          env: {},
          ...pm2ProcessDefaults
        }
      ])
      .exhaustive()
  }
}
