import type { StartOptions } from 'pm2'
import { match } from 'ts-pattern'
import { BaseStartOptionsBuilder } from '@/src/libs/startOptionsBuilder/BaseStartOptionsBuilder'
import { pm2ProcessDefaults } from '@/src/libs/startOptionsBuilder/defaults'

/**
 * Build PostgreSQL PM2 start options.
 */
export class PostgreSqlStartOptionsBuilder extends BaseStartOptionsBuilder {
  build(): StartOptions[] {
    const postgresComposeFile = 'src/templates/docker-compose.postgresql.yml'
    const postgresComposeCommand = [
      `trap "docker compose -f ${postgresComposeFile} down --remove-orphans -v >/dev/null 2>&1 || true" INT TERM EXIT`,
      `docker compose -f ${postgresComposeFile} up --force-recreate`
    ].join('\n')

    return match(this._presetLoader.getValue('postgres'))
      .with({ enabled: false }, () => this.emptyStartOptions)
      .with({ enabled: 'localDocker' }, ({ localPort }) => [
        {
          name: 'postgresql-local',
          cwd: process.cwd(),
          script: 'sh',
          args: ['-c', postgresComposeCommand],
          env: { PG_PORT: localPort },
          ...pm2ProcessDefaults
        }
      ])
      .with({ enabled: 'kubePortForward' }, ({ localPort, remotePort }) => [
        {
          name: 'postgresql-port-forward',
          cwd: process.cwd(),
          script: 'kubectl',
          args: this._kubeClusterHelper.buildKubePortForwardArgs(
            'platform-postgres',
            localPort,
            remotePort
          ),
          env: { PG_PORT: localPort },
          ...pm2ProcessDefaults
        }
      ])
      .exhaustive()
  }
}
