import { definePreset } from '@/src/presets/helpers/definePreset'
import { localFeatureFlagEnvVars } from '@/src/presets/helpers/featureFlags'
import { services } from '@/src/presets/helpers/serviceCatalog'

const localSecretEnvVars = {
  LAUNCHDARKLY_SDK_KEY: 'local',
  OTEL_EXPORTER_OTLP_ENDPOINT: 'http://localhost:4317'
}
const localConnectionSecretKey = 'mZxU8aHvC9vJ5I7Q5O4kEY6gyEgf0kKzVQ7K0DPtN8U='

/**
 * Full offline preset — local services and local Docker infrastructure.
 *
 * LocalAKV is still seeded from Azure during localstack build, but application
 * processes get explicit local values so they do not fetch kube/Azure secrets.
 */
const presetDescription = [
  'Runs CX and AI services locally with the regular service-ai-data path,',
  'local Docker infrastructure, LocalAKV, and Ollama; app processes use local',
  'env values at runtime.'
].join(' ')

export default definePreset(
  {
    whenToUse: 'Mostly offline full-stack work with service-ai-data',
    description: presetDescription
  },
  () => ({
    elasticSearch: {
      enabled: 'localDocker',
      ...services.elasticSearch.localDocker
    },
    postgres: { enabled: 'localDocker', ...services.postgres.localDocker },
    redis: { enabled: 'localDocker', url: services.redis.localDocker.url },
    ollama: {
      enabled: 'localDocker',
      ...services.ollama.localDocker
    },
    localakv: {
      enabled: 'local',
      url: services.localakv.local.url,
      envVars: services.localakv.local.baseEnvVars
    },

    serviceUxClientWebapp: {
      enabled: 'local',
      ...services.serviceUxClientWebapp,
      envVars: {
        VITE_AG_GRID_LICENSE_KEY: ''
      }
    },
    serviceUxClientWebappOnboarding: {
      enabled: 'local',
      ...services.serviceUxClientWebappOnboarding,
      envVars: {
        VITE_AG_GRID_LICENSE_KEY: ''
      }
    },
    serviceUxApiWebapp: {
      enabled: 'local',
      ...services.serviceUxApiWebapp,
      envVars: {
        SEND_GRID_API_KEY: '',
        LAUNCHDARKLY_SDK_KEY: 'local'
      }
    },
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
        AKV_VAULT_NAME: 'local',
        LAUNCHDARKLY_SDK_KEY: 'local',
        REDIS_KEY_PREFIX: 'service-ai-data:local:offline'
      }
    },
    serviceAiRelationalData: {
      enabled: false
    },
    serviceAiConnectionManager: {
      enabled: 'local',
      ...services.serviceAiConnectionManager,
      envVars: {
        CONNECTION_SECRET_KEY: localConnectionSecretKey
      }
    },
    serviceAiWorkflow: {
      enabled: 'local',
      ...services.serviceAiWorkflow,
      envVars: {
        LAUNCHDARKLY_SDK_KEY: 'local'
      }
    },
    serviceAiLlm: {
      enabled: 'local',
      ...services.serviceAiLlm,
      waitFor: ['ollama'],
      envVars: {
        VLLM_API_URL: `${services.ollama.localDocker.url}/v1`,
        CHAT_OPENAI_API_KEY: 'local',
        GPT_MODEL_NAME: services.ollama.localDocker.model
      }
    },
    serviceAiClaim: { enabled: 'local', ...services.serviceAiClaim },
    serviceAiExecutor: {
      enabled: 'local',
      ...services.serviceAiExecutor,
      envVars: localSecretEnvVars
    }
  })
)
