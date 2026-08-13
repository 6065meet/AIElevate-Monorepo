import { match } from 'ts-pattern'
import { BaseStartOptionsBuilder } from '@/src/libs/startOptionsBuilder/BaseStartOptionsBuilder'
import { pm2ProcessDefaults } from '@/src/libs/startOptionsBuilder/defaults'
import { extractPort } from '@/src/utils/urls'

/**
 * Encode a string so it can be safely transmitted through Docker env vars.
 */
function encodeSeedValue(value: string): string {
  return Buffer.from(value, 'utf-8').toString('base64')
}

/**
 * Build Redis PM2 start options.
 */
export class RedisStartOptionsBuilder extends BaseStartOptionsBuilder {
  /**
   * Build PM2 start options for the Redis stack.
   */
  build() {
    return match(this._presetLoader.getValue('redis'))
      .with({ enabled: false }, () => this.emptyStartOptions)
      .with({ enabled: 'localDocker' }, preset_ => {
        const redisComposeFile = 'src/templates/docker-compose.redis.yml'
        const redisComposeCommand = [
          `trap "docker compose -f ${redisComposeFile} down --remove-orphans >/dev/null 2>&1 || true" INT TERM EXIT`,
          `docker compose -f ${redisComposeFile} up --force-recreate`
        ].join('\n')

        return [
          {
            name: 'redis',
            cwd: process.cwd(),
            script: 'sh',
            args: ['-c', redisComposeCommand],
            env: {
              REDIS_PORT: extractPort(preset_.url),
              REDIS_COMMANDER_PORT: '6380',
              REDIS_SEED_ENTRIES: this.buildSeedEntries(preset_.seedEntries),
              ...(preset_.envVars ?? {})
            },
            ...pm2ProcessDefaults,
            autorestart: false
          }
        ]
      })
      .exhaustive()
  }

  /**
   * Convert configured Redis seed entries into base64 pairs for the seeder container.
   */
  private buildSeedEntries(seedEntries?: Record<string, string>): string {
    if (!seedEntries || Object.keys(seedEntries).length === 0) {
      return ''
    }

    return Object.entries(seedEntries)
      .map(
        ([key, value]) => `${encodeSeedValue(key)} ${encodeSeedValue(value)}`
      )
      .join('\n')
  }
}
