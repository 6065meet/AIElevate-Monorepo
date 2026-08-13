import { createPreset } from '@/src/presets/default'

/**
 * Preset for running against a local Elasticsearch instance (e.g. docker-compose).
 */
const localEsPreset = createPreset({
  // ElasticSearch
  elasticSearch: {
    enabled: 'localDocker',
    // do not change, it's hardcoded in src/templates/docker-compose.elasticsearch.yml
    localPort: '9200'
  }
})

export default localEsPreset
