import type { StartOptions } from 'pm2'
import { match } from 'ts-pattern'
import { BaseStartOptionsBuilder } from '@/src/libs/startOptionsBuilder/BaseStartOptionsBuilder'
import { pm2ProcessDefaults } from '@/src/libs/startOptionsBuilder/defaults'

/**
 * Build ElasticSearch PM2 start options.
 */
export class ElasticSearchStartOptionsBuilder extends BaseStartOptionsBuilder {
  build(): StartOptions[] {
    return match(this._presetLoader.getValue('elasticSearch'))
      .with({ enabled: false }, () => this.emptyStartOptions)
      .with({ enabled: 'localDocker' }, () => [
        {
          name: 'elasticsearch-local',
          cwd: process.cwd(),
          script: 'docker',
          args: this._dockerOptionsHelper.buildComposeUpArgs(
            'src/templates/docker-compose.elasticsearch.yml'
          ),
          env: {},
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
