import { match } from 'ts-pattern'
import { BaseStartOptionsBuilder } from '@/src/libs/startOptionsBuilder/BaseStartOptionsBuilder'
import { pm2ProcessDefaults } from '@/src/libs/startOptionsBuilder/defaults'
import { extractPort } from '@/src/utils/urls'

/**
 * Build Ollama PM2 start options.
 */
export class OllamaStartOptionsBuilder extends BaseStartOptionsBuilder {
  /**
   * Build PM2 start options for the local Ollama stack.
   */
  build() {
    return match(this._presetLoader.getValue('ollama'))
      .with({ enabled: false }, () => this.emptyStartOptions)
      .with({ enabled: 'localDocker' }, preset_ => {
        const ollamaComposeFile = 'src/templates/docker-compose.ollama.yml'
        const ollamaComposeCommand = [
          `trap "docker compose -f ${ollamaComposeFile} down --remove-orphans >/dev/null 2>&1 || true" INT TERM EXIT`,
          `docker compose -f ${ollamaComposeFile} up --force-recreate`
        ].join('\n')

        return [
          {
            name: 'ollama-local',
            cwd: process.cwd(),
            script: 'sh',
            args: ['-c', ollamaComposeCommand],
            env: {
              OLLAMA_PORT: extractPort(preset_.url),
              OLLAMA_MODEL: preset_.model,
              ...(preset_.envVars ?? {})
            },
            ...pm2ProcessDefaults,
            autorestart: false
          }
        ]
      })
      .exhaustive()
  }
}
