import { definePreset } from '@/src/presets/helpers/definePreset'
import { localFeatureFlagEnvVars } from '@/src/presets/helpers/featureFlags'
import { services } from '@/src/presets/helpers/serviceCatalog'

const localSecretEnvVars = {
  LAUNCHDARKLY_SDK_KEY: 'local',
  OTEL_EXPORTER_OTLP_ENDPOINT: 'http://localhost:4317'
}
const localConnectionSecretKey = 'mZxU8aHvC9vJ5I7Q5O4kEY6gyEgf0kKzVQ7K0DPtN8U='

/**
 * Full offline preset with service-ai-relational-data instead of service-ai-data.
 *
 * This stays as a file-backed preset so the data-service choice follows the
 * same explicit preset model as the rest of localstack.
 */
const presetDescription = [
  'Runs CX and AI services locally through service-ai-relational-data instead',
  'of service-ai-data, with local Docker infrastructure, LocalAKV, and Ollama.'
].join(' ')

export default definePreset(
  {
    whenToUse: 'Mostly offline full-stack work with relational data',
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
      enabled: false
    },
    serviceAiRelationalData: {
      enabled: 'local',
      ...services.serviceAiRelationalData,
      waitFor: ['localakv'],
      envVars: {
        ...localSecretEnvVars,
        AKV_VAULT_NAME: 'local'
      }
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
