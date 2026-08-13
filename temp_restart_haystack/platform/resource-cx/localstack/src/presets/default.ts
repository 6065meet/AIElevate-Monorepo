import type { Preset } from '@/src/types'
import { deepMerge } from '@/src/utils/object'

/**
 * Default preset to run (almost) all services locally.
 *
 * Do not change this file, duplicate it to a custom-<preset>.ts file if you
 * really need to change the default configuration.
 *
 * Changing default urls and ports is not guaranteed to work as some of them
 * are hardcoded in the source code or in the templates (e.g. docker-compose.elasticsearch.yml).
 */
const defaultPreset: Preset = {
  platformEnvironment: 'dev',

  // ElasticSearch
  elasticSearch: {
    enabled: 'kubePortForward',
    // use 9201 to avoid local ES conflicts
    localPort: '9201',
    remotePort: '9200'
  },

  // Redis
  redis: {
    enabled: 'localDocker',
    url: 'redis://localhost:6379'
  },

  // AKV
  akv: {
    enabled: true,
    // static value for now, supposed coming from AKV
    esUrl: 'https://localhost:9201'
  },

  // CX Services

  serviceUxClientWebapp: {
    enabled: 'local',
    url: 'http://localhost:5173'
  },
  serviceUxApiWebapp: {
    enabled: 'local',
    url: 'http://localhost:3000'
  },
  serviceUxReportGenerator: {
    enabled: 'local',
    url: 'http://localhost:4000'
  },

  // AI services

  serviceAiGateway: {
    enabled: 'local',
    url: 'http://localhost:8000',
    debugPort: '5678'
  },
  serviceAiData: {
    enabled: 'local',
    url: 'http://localhost:8002',
    debugPort: '5679'
  },
  serviceAiConnectionManager: {
    enabled: 'local',
    url: 'http://localhost:8003',
    debugPort: '5680'
  },
  serviceAiWorkflow: {
    enabled: 'local',
    url: 'http://localhost:8004',
    debugPort: '5681'
  },
  serviceAiLlm: {
    enabled: 'local',
    url: 'http://localhost:8005',
    debugPort: '5682'
  }
}

/**
 * Create a preset by merging the default preset with a partial preset provided as an argument.
 */
export function createPreset(partialPreset: Partial<Preset>): Preset {
  return deepMerge(defaultPreset, partialPreset)
}

export default defaultPreset
