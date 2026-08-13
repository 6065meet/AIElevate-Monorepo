import { definePreset } from '@/src/presets/helpers/definePreset'
import { localFeatureFlagEnvVars } from '@/src/presets/helpers/featureFlags'
import { services } from '@/src/presets/helpers/serviceCatalog'

/**
 * All services locally — ES, Postgres, Redis run as local Docker containers.
 */
const presetDescription = [
  'Runs CX and AI services locally, including service-ai-feature-flag, with',
  'local Docker Elasticsearch, Postgres, Redis, and LocalAKV.'
].join(' ')

export default definePreset(
  {
    whenToUse: 'Broad local development without remote ES/Postgres',
    description: presetDescription
  },
  () => ({
    elasticSearch: {
      enabled: 'localDocker',
      ...services.elasticSearch.localDocker
    },
    postgres: { enabled: 'localDocker', ...services.postgres.localDocker },
    redis: { enabled: 'localDocker', url: services.redis.localDocker.url },
    localakv: {
      enabled: 'local',
      url: services.localakv.local.url,
      envVars: services.localakv.local.baseEnvVars
    },

    serviceUxClientWebapp: {
      enabled: 'local',
      ...services.serviceUxClientWebapp
    },
    serviceUxClientWebappOnboarding: {
      enabled: 'local',
      ...services.serviceUxClientWebappOnboarding
    },
    serviceUxApiWebapp: { enabled: 'local', ...services.serviceUxApiWebapp },
    serviceUxReportGenerator: {
      enabled: 'local',
      ...services.serviceUxReportGenerator
    },

    serviceAiGateway: { enabled: 'local', ...services.serviceAiGateway },
    serviceAiFeatureFlag: {
      enabled: 'local',
      ...services.serviceAiFeatureFlag,
      envVars: localFeatureFlagEnvVars
    },
    serviceAiData: {
      enabled: 'local',
      ...services.serviceAiData,
      waitFor: ['localakv'],
      envVars: {
        ...services.serviceAiData.envVars,
        REDIS_KEY_PREFIX: 'service-ai-data:local:default'
      }
    },
    serviceAiRelationalData: {
      enabled: 'local',
      ...services.serviceAiRelationalData,
      waitFor: ['localakv']
    },
    serviceAiConnectionManager: {
      enabled: 'local',
      ...services.serviceAiConnectionManager
    },
    serviceAiWorkflow: {
      enabled: 'local',
      ...services.serviceAiWorkflow
    },
    serviceAiLlm: { enabled: 'local', ...services.serviceAiLlm },
    serviceAiClaim: { enabled: 'local', ...services.serviceAiClaim },
    serviceAiExecutor: { enabled: 'local', ...services.serviceAiExecutor }
  })
)
