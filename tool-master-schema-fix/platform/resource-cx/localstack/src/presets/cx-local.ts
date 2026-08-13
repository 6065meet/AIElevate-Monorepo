import { definePreset } from '@/src/presets/helpers/definePreset'
import { localFeatureFlagEnvVars } from '@/src/presets/helpers/featureFlags'
import { services } from '@/src/presets/helpers/serviceCatalog'

/**
 * CX + AI data services locally with local Docker infrastructure.
 * Runs CX services, service-ai-gateway, service-ai-feature-flag,
 * service-ai-connection-manager, service-ai-data, and service-ai-relational-data.
 * Other AI services are disabled by omission.
 */
const presetDescription = [
  'Runs CX apps, service-ai-gateway, service-ai-feature-flag,',
  'service-ai-connection-manager, service-ai-data, and service-ai-relational-data',
  'locally with local Docker Elasticsearch, Postgres, Redis, and LocalAKV.'
].join(' ')

export default definePreset(
  {
    whenToUse: 'Full local CX work with core AI data services',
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
      ...services.serviceAiConnectionManager,
      envVars: {
        // Stable local Fernet key keeps local connection rows decryptable across restarts.
        CONNECTION_SECRET_KEY: 'mZxU8aHvC9vJ5I7Q5O4kEY6gyEgf0kKzVQ7K0DPtN8U='
      }
    }
  })
)
