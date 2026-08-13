import type { StartOptions } from 'pm2'
import { match } from 'ts-pattern'
import { BaseStartOptionsBuilder } from '@/src/libs/startOptionsBuilder/BaseStartOptionsBuilder'
import { pm2ProcessDefaults } from '@/src/libs/startOptionsBuilder/defaults'

/**
 * Build ElasticSearch PM2 start options.
 */
export class ElasticSearchStartOptionsBuilder extends BaseStartOptionsBuilder {
  build(): StartOptions[] {
    const elasticsearchComposeFile =
      'src/templates/docker-compose.elasticsearch.yml'
    const elasticsearchComposeCommand = [
      `trap "docker compose -f ${elasticsearchComposeFile} down --remove-orphans >/dev/null 2>&1 || true" INT TERM EXIT`,
      'docker volume create localstack-elasticsearch-data >/dev/null',
      `docker compose -f ${elasticsearchComposeFile} up --force-recreate`
    ].join('\n')

    return match(this._presetLoader.getValue('elasticSearch'))
      .with({ enabled: false }, () => this.emptyStartOptions)
      .with({ enabled: 'localDocker' }, () => [
        {
          name: 'elasticsearch-local',
          cwd: process.cwd(),
          script: 'sh',
          args: ['-c', elasticsearchComposeCommand],
          env: {},
          // Increase kill timeout to allow Elasticsearch to shut down gracefully and avoid data corruption
          kill_timeout: 15000,
          ...pm2ProcessDefaults
        }
      ])
      .with({ enabled: 'kubePortForward' }, ({ localPort, remotePort }) => [
        {
          name: 'elasticsearch-port-forward',
          cwd: process.cwd(),
          script: 'kubectl',
          args: this._kubeClusterHelper.buildKubePortForwardArgs(
            'platform-es-http',
            localPort,
            remotePort
          ),
          env: {},
          ...pm2ProcessDefaults
        }
      ])
      .exhaustive()
  }
}
