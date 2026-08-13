import { definePreset } from '@/src/presets/helpers/definePreset'
import { localFeatureFlagEnvVars } from '@/src/presets/helpers/featureFlags'
import { services } from '@/src/presets/helpers/serviceCatalog'

/**
 * Onboarding flow testing preset — local Docker infra with intentionally wrong
 * ES credentials to trigger the onboarding flow.
 */
const presetDescription = [
  'Runs the local stack with local Docker infrastructure and intentionally',
  'wrong Elasticsearch credentials so the product enters onboarding.'
].join(' ')

export default definePreset(
  {
    whenToUse: 'Testing the onboarding recovery flow',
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
      envVars: {
        ...services.localakv.local.baseEnvVars,
        // Unset email to mimic fresh install — triggers onboarding
        ES_ADMIN_EMAIL: '',
        // Wrong password to trigger onboarding flow
        ES_PASSWORD: 'elastic_password2'
      }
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
        ES_USER: 'elastic',
        ES_PASSWORD: 'elastic_password2',
        REDIS_KEY_PREFIX: 'service-ai-data:local:default'
      }
    },
    serviceAiRelationalData: {
      enabled: 'local',
      ...services.serviceAiRelationalData,
      waitFor: ['localakv']
    }
  })
)
