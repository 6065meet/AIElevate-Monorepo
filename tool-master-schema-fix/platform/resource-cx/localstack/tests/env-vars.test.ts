import { describe, expect, it } from 'vitest'
import { getLocalAkvEnvVars } from '../src/libs/envVars/localakv'
import { serviceAiClaimEnvVars } from '../src/libs/envVars/serviceAiClaim'
import { serviceAiConnectionManagerEnvVars } from '../src/libs/envVars/serviceAiConnectionManager'
import { getServiceAiDataEnvVars } from '../src/libs/envVars/serviceAiData'
import { serviceAiExecutorEnvVars } from '../src/libs/envVars/serviceAiExecutor'
import { getServiceAiFeatureFlagEnvVars } from '../src/libs/envVars/serviceAiFeatureFlag'
import { getServiceAiGatewayEnvVars } from '../src/libs/envVars/serviceAiGateway'
import { serviceAiLlmEnvVars } from '../src/libs/envVars/serviceAiLlm'
import { getServiceAiRelationalDataEnvVars } from '../src/libs/envVars/serviceAiRelationalData'
import { serviceAiWorkflowEnvVars } from '../src/libs/envVars/serviceAiWorkflow'
import { getServiceUxApiWebappEnvVars } from '../src/libs/envVars/serviceUxApiWebapp'
import { getServiceUxClientWebappEnvVars } from '../src/libs/envVars/serviceUxClientWebapp'
import { getServiceUxClientWebappOnboardingEnvVars } from '../src/libs/envVars/serviceUxClientWebappOnboarding'
import { getServiceUxReportGeneratorEnvVars } from '../src/libs/envVars/serviceUxReportGenerator'
import aiPreset from '../src/presets/ai'
import cxLocalPreset from '../src/presets/cx-local'
import defaultPreset from '../src/presets/default'
import offlinePreset from '../src/presets/offline'
import offlineRelationalPreset from '../src/presets/offline-relational'
import type { Preset } from '../src/types'
import { createKubeMock, createPresetLoaderMock } from './helpers'

function createBasePresetValues(): Partial<Preset> {
  return {
    localakv: {
      enabled: 'local',
      url: 'http://localhost:3700',
      envVars: { ES_PASSWORD: 'override' }
    },
    redis: { enabled: 'localDocker', url: 'redis://localhost:6379' },
    serviceUxClientWebapp: { enabled: 'local', url: 'http://localhost:5173' },
    serviceUxClientWebappOnboarding: {
      enabled: 'local',
      url: 'http://localhost:5174'
    },
    serviceUxApiWebapp: { enabled: 'local', url: 'http://localhost:3000' },
    serviceUxReportGenerator: {
      enabled: 'local',
      url: 'http://localhost:4000'
    },
    serviceAiGateway: {
      enabled: 'local',
      url: 'http://localhost:8000',
      debugPort: '5678'
    },
    serviceAiFeatureFlag: {
      enabled: 'local',
      url: 'http://localhost:8011',
      debugPort: '5686'
    },
    serviceAiData: {
      enabled: 'local',
      url: 'http://localhost:8002',
      debugPort: '5679'
    },
    serviceAiRelationalData: {
      enabled: 'local',
      url: 'http://localhost:8010',
      debugPort: '5685'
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
    },
    serviceAiClaim: {
      enabled: 'local',
      url: 'http://localhost:8006',
      debugPort: '5683'
    },
    serviceAiExecutor: {
      enabled: 'local',
      url: 'http://localhost:8007',
      debugPort: '5684'
    }
  }
}

describe('env var managers', () => {
  it('does not fetch AKV secrets when localakv is disabled', async () => {
    const preset = createPresetLoaderMock({
      ...createBasePresetValues(),
      localakv: { enabled: false }
    })
    const kube = {
      ...createKubeMock({}),
      async getAllAkvSecrets() {
        throw new Error('should not fetch all AKV secrets')
      }
    }

    const env = await getLocalAkvEnvVars(preset, kube)

    expect(env).toEqual({})
  })

  it('builds localakv env vars and applies env-style secret override mapping', async () => {
    const preset = createPresetLoaderMock(createBasePresetValues())
    const kube = createKubeMock({
      'es-password': 'old-value',
      'es-user': 'elastic'
    })

    const env = await getLocalAkvEnvVars(preset, kube)

    expect(env.PORT).toBe('3700')
    expect(env.LOCALAKV_SEED_SECRETS_JSON).toBeDefined()

    const seed = JSON.parse(env.LOCALAKV_SEED_SECRETS_JSON)
    expect(seed['es-password'].value).toBe('override')
    expect(seed['es-password'].contentType).toBe('text/plain')
  })

  it('keeps an explicitly empty ES_ADMIN_EMAIL override instead of AKV default', async () => {
    const preset = createPresetLoaderMock({
      ...createBasePresetValues(),
      localakv: {
        enabled: 'local',
        url: 'http://localhost:3700',
        envVars: { ES_ADMIN_EMAIL: '' }
      }
    })
    const kube = createKubeMock({
      'es-admin-email': 'admin@example.com'
    })

    const env = await getLocalAkvEnvVars(preset, kube)
    const seed = JSON.parse(env.LOCALAKV_SEED_SECRETS_JSON)

    expect(seed['es-admin-email'].value).toBe('')
    expect(seed['es-admin-email'].contentType).toBe('text/plain')
  })

  it('adds preset env vars as new local-only seeds when absent from AKV', async () => {
    const preset = createPresetLoaderMock({
      ...createBasePresetValues(),
      localakv: {
        enabled: 'local',
        url: 'http://localhost:3700',
        envVars: {
          POSTGRES_HOST: 'localhost',
          POSTGRES_PORT: '5432',
          POSTGRES_USER: 'relational_user',
          POSTGRES_PASSWORD: 'relational_password',
          POSTGRES_DATABASE: 'relational_db'
        }
      }
    })
    // Kube has no postgres secrets — they should be seeded from envVars
    const kube = createKubeMock({
      'es-password': 'es-secret'
    })

    const env = await getLocalAkvEnvVars(preset, kube)
    const seed = JSON.parse(env.LOCALAKV_SEED_SECRETS_JSON)

    expect(seed['postgres-host'].value).toBe('localhost')
    expect(seed['postgres-port'].value).toBe('5432')
    expect(seed['postgres-user'].value).toBe('relational_user')
    expect(seed['postgres-password'].value).toBe('relational_password')
    expect(seed['postgres-database'].value).toBe('relational_db')
  })

  // The ai and default presets both reach the REAL platform-es-http (via
  // port-forward) and the REAL external Azure Postgres (directly). Credentials
  // must survive from AKV and must NOT be clobbered with local-Docker defaults.
  // Only the ES endpoint is overridden to the local port-forward; Postgres
  // host/port pass through untouched so services connect to Azure directly
  // (there is no `platform-postgres` service to port-forward).
  const clusterConnectedPresets = [
    ['ai', aiPreset],
    ['default', defaultPreset]
  ] as const

  for (const [name, preset] of clusterConnectedPresets) {
    it(`${name} preset seeds real AKV credentials, overrides only the ES endpoint, and leaves Postgres direct`, async () => {
      const presetLoader = createPresetLoaderMock({
        ...createBasePresetValues(),
        localakv: {
          enabled: 'local',
          url: preset.localakv.enabled ? preset.localakv.url : '',
          envVars: preset.localakv.enabled ? preset.localakv.envVars : {}
        }
      })
      const kube = createKubeMock({
        'es-url': 'https://platform-es-http.ai.svc:9200',
        'es-user': 'elastic',
        'es-password': 'real-platform-secret',
        'es-http-ca':
          '-----BEGIN CERTIFICATE-----\nreal\n-----END CERTIFICATE-----',
        'postgres-host': 'temp-development.postgres.database.azure.com',
        'postgres-port': '5432',
        'postgres-user': 'real_pg_user',
        'postgres-password': 'real-pg-secret'
      })

      const env = await getLocalAkvEnvVars(presetLoader, kube)
      const seed = JSON.parse(env.LOCALAKV_SEED_SECRETS_JSON)

      // Credentials pass through from AKV untouched.
      expect(seed['es-password'].value).toBe('real-platform-secret')
      expect(seed['es-user'].value).toBe('elastic')
      expect(seed['postgres-password'].value).toBe('real-pg-secret')
      expect(seed['postgres-user'].value).toBe('real_pg_user')

      // ES endpoint points at the local port-forward; CA emptied so verify_certs off.
      expect(seed['es-url'].value).toBe('https://localhost:9200')
      expect(seed['es-http-ca'].value).toBe('')

      // Postgres host/port are NOT overridden — services reach Azure directly.
      expect(seed['postgres-host'].value).toBe(
        'temp-development.postgres.database.azure.com'
      )
      expect(seed['postgres-port'].value).toBe('5432')
    })

    it(`${name} preset does not run a Postgres port-forward (external Azure instance)`, () => {
      // Regression: `postgres: kubePortForward` targeted a nonexistent
      // `platform-postgres` service and crash-looped. Postgres must be disabled
      // so no doomed port-forward process is launched.
      expect(preset.postgres.enabled).toBe(false)
    })
  }

  it('builds service-ai-data env vars with AKV and redis dependencies', async () => {
    const preset = createPresetLoaderMock(createBasePresetValues())
    const kube = createKubeMock({
      akvVaultName: 'akv-dev',
      akvEsUser: 'elastic',
      akvEsPassword: 'secret',
      launchDarklyKeySecret: 'ld-key'
    })

    const env = await getServiceAiDataEnvVars(preset, kube)

    expect(env).toMatchObject({
      PORT: '8002',
      DEBUG_PORT: '5679',
      AKV_MODE: 'local',
      AKV_VAULT_NAME: 'akv-dev',
      LOCAL_AKV_BASE_URL: 'http://localhost:3700',
      CONNECTIONS_MODE: 'remote',
      CONNECTIONS_SERVICE_URL: 'http://localhost:8003',
      FEATURE_FLAG_SERVICE_URL: 'http://localhost:8011',
      LAUNCHDARKLY_SDK_KEY: 'ld-key',
      REDIS_URL: 'redis://localhost:6379'
    })
    expect(env.REDIS_KEY_PREFIX).toMatch(/^service-ai-data:local:/)
    expect(env.AILEVATE_CUSTOMER_BUILD_ID).toBeUndefined()
  })

  it('generates a fresh service-ai-data build id for local Elasticsearch', async () => {
    const preset = createPresetLoaderMock({
      ...createBasePresetValues(),
      elasticSearch: { enabled: 'localDocker', localPort: '9200' }
    })
    const kube = createKubeMock({
      akvVaultName: 'akv-dev',
      launchDarklyKeySecret: 'ld-key'
    })

    const firstEnv = await getServiceAiDataEnvVars(preset, kube)
    const secondEnv = await getServiceAiDataEnvVars(preset, kube)

    expect(firstEnv.AILEVATE_CUSTOMER_BUILD_ID).toMatch(/^local-es-/)
    expect(secondEnv.AILEVATE_CUSTOMER_BUILD_ID).toMatch(/^local-es-/)
    expect(secondEnv.AILEVATE_CUSTOMER_BUILD_ID).not.toBe(
      firstEnv.AILEVATE_CUSTOMER_BUILD_ID
    )
  })

  it('builds service-ai-relational-data env vars with AKV-sourced postgres creds (dev)', async () => {
    const preset = createPresetLoaderMock(createBasePresetValues())
    const kube = createKubeMock({
      akvVaultName: 'akv-dev',
      launchDarklyKeySecret: 'ld-key',
      otelExporterOtlpEndpoint: 'http://otel.local:4317'
    })

    const env = await getServiceAiRelationalDataEnvVars(preset, kube)

    expect(env).toMatchObject({
      PORT: '8010',
      DEBUG_PORT: '5685',
      POSTGRES_DATABASE: 'postgres',
      ENVIRONMENT: 'local',
      PROMETHEUS_ENABLED: 'false',
      LAUNCHDARKLY_SDK_KEY: 'ld-key',
      AILEVATE_CUSTOMER_ENVIRONMENT: 'local',
      REDIS_URL: 'redis://localhost:6379',
      AKV_MODE: 'local',
      AKV_VAULT_NAME: 'akv-dev',
      LOCAL_AKV_BASE_URL: 'http://localhost:3700',
      OTEL_EXPORTER_OTLP_ENDPOINT: 'http://otel.local:4317'
    })
    expect(env.REDIS_KEY_PREFIX).toMatch(/^service-ai-relational-data:local:/)
    // PostgreSQL host/port/user/password come from AKV, not direct env vars
    expect(env.POSTGRES_HOST).toBeUndefined()
    expect(env.POSTGRES_PORT).toBeUndefined()
    expect(env.POSTGRES_USER).toBeUndefined()
    expect(env.POSTGRES_PASSWORD).toBeUndefined()
  })

  it('uses relational_db for service-ai-relational-data with local PostgreSQL', async () => {
    const preset = createPresetLoaderMock({
      ...createBasePresetValues(),
      postgres: { enabled: 'localDocker', localPort: '5432' }
    })
    const kube = createKubeMock({
      akvVaultName: 'akv-dev',
      launchDarklyKeySecret: 'ld-key',
      otelExporterOtlpEndpoint: 'http://otel.local:4317'
    })

    const env = await getServiceAiRelationalDataEnvVars(preset, kube)

    expect(env.POSTGRES_DATABASE).toBe('relational_db')
  })

  it('uses postgres database for service-ai-relational-data with port-forwarded PostgreSQL', async () => {
    const preset = createPresetLoaderMock({
      ...createBasePresetValues(),
      postgres: {
        enabled: 'kubePortForward',
        localPort: '5432',
        remotePort: '5432'
      }
    })
    const kube = createKubeMock({
      akvVaultName: 'akv-dev',
      launchDarklyKeySecret: 'ld-key',
      otelExporterOtlpEndpoint: 'http://otel.local:4317'
    })

    const env = await getServiceAiRelationalDataEnvVars(preset, kube)

    expect(env.POSTGRES_DATABASE).toBe('postgres')
  })

  it('does not fetch service-ai-relational-data kube vars when disabled', async () => {
    const preset = createPresetLoaderMock({
      ...createBasePresetValues(),
      serviceAiRelationalData: { enabled: false }
    })
    const kube = {
      ...createKubeMock({}),
      async getVars() {
        throw new Error('should not fetch broad kube vars')
      },
      async getLaunchDarklyKeySecret() {
        throw new Error('should not fetch launchdarkly key')
      },
      async getAkvVaultName() {
        throw new Error('should not fetch AKV vault name')
      },
      async getOtelExporterOtlpEndpoint() {
        throw new Error('should not fetch OTEL endpoint')
      }
    }

    const env = await getServiceAiRelationalDataEnvVars(preset, kube)

    expect(env).toEqual({})
  })

  it('prefers service-ai-relational-data overrides over kube-backed values', async () => {
    const preset = createPresetLoaderMock({
      ...createBasePresetValues(),
      serviceAiRelationalData: {
        enabled: 'local',
        url: 'http://localhost:8010',
        debugPort: '5685',
        envVars: {
          AKV_VAULT_NAME: 'local',
          LAUNCHDARKLY_SDK_KEY: 'local-ld',
          OTEL_EXPORTER_OTLP_ENDPOINT: 'http://localhost:4317'
        }
      }
    })
    const kube = {
      ...createKubeMock({}),
      async getVars() {
        throw new Error('should not fetch broad kube vars')
      },
      async getLaunchDarklyKeySecret() {
        throw new Error('should not fetch launchdarkly key')
      },
      async getAkvVaultName() {
        throw new Error('should not fetch AKV vault name')
      },
      async getOtelExporterOtlpEndpoint() {
        throw new Error('should not fetch OTEL endpoint')
      }
    }

    const env = await getServiceAiRelationalDataEnvVars(preset, kube)

    expect(env).toMatchObject({
      AKV_VAULT_NAME: 'local',
      LAUNCHDARKLY_SDK_KEY: 'local-ld',
      OTEL_EXPORTER_OTLP_ENDPOINT: 'http://localhost:4317'
    })
  })

  it('omits AKV vars for service-ai-relational-data in non-dev environments', async () => {
    const preset = createPresetLoaderMock(createBasePresetValues(), 'staging')
    const kube = createKubeMock({
      akvVaultName: 'akv-staging',
      launchDarklyKeySecret: 'ld-key',
      otelExporterOtlpEndpoint: 'http://otel.local:4317'
    })

    const env = await getServiceAiRelationalDataEnvVars(preset, kube)

    expect(env).toMatchObject({
      PORT: '8010',
      DEBUG_PORT: '5685',
      POSTGRES_DATABASE: 'postgres',
      ENVIRONMENT: 'local',
      PROMETHEUS_ENABLED: 'false',
      LAUNCHDARKLY_SDK_KEY: 'ld-key',
      AILEVATE_CUSTOMER_ENVIRONMENT: 'local',
      REDIS_URL: 'redis://localhost:6379',
      OTEL_EXPORTER_OTLP_ENDPOINT: 'http://otel.local:4317'
    })
    expect(env.REDIS_KEY_PREFIX).toMatch(/^service-ai-relational-data:local:/)
    expect(env.AKV_MODE).toBeUndefined()
    expect(env.AKV_VAULT_NAME).toBeUndefined()
    expect(env.LOCAL_AKV_BASE_URL).toBeUndefined()
  })

  it('builds service-ai-gateway env vars with downstream urls', async () => {
    const preset = createPresetLoaderMock(createBasePresetValues())

    const env = await getServiceAiGatewayEnvVars(preset)

    expect(env).toMatchObject({
      PORT: '8000',
      DEBUG_PORT: '5678',
      DATA_SERVICE_URL: 'http://localhost:8002',
      RELATIONAL_DATA_SERVICE_URL: 'http://localhost:8010',
      CONNECTION_MANAGER_SERVICE_URL: 'http://localhost:8003',
      WORKFLOW_SERVICE_URL: 'http://localhost:8004',
      LLM_SERVICE_URL: 'http://localhost:8005',
      CLAIM_SERVICE_URL: 'http://localhost:8006'
    })
  })

  it('builds service-ai-feature-flag env vars from kube-backed defaults', async () => {
    const preset = createPresetLoaderMock(createBasePresetValues())
    const kube = createKubeMock({ launchDarklyKeySecret: 'ld-key' })

    const env = await getServiceAiFeatureFlagEnvVars(preset, kube)

    expect(env).toMatchObject({
      PORT: '8011',
      DEBUG_PORT: '5686',
      SERVICE_NAME: 'service-ai-feature-flag',
      AILEVATE_CUSTOMER_ENVIRONMENT: 'dev',
      LAUNCHDARKLY_SDK_KEY: 'ld-key',
      DEFAULT_FLAG_FALLBACKS: '{}'
    })
  })

  it('prefers service-ai-feature-flag preset overrides over kube-backed values', async () => {
    const preset = createPresetLoaderMock({
      ...createBasePresetValues(),
      serviceAiFeatureFlag: {
        enabled: 'local',
        url: 'http://localhost:8011',
        debugPort: '5686',
        envVars: {
          LAUNCHDARKLY_SDK_KEY: '',
          DEFAULT_FLAG_FALLBACKS:
            '{"release-ai-11224-allow-pipeline-interruption":true}'
        }
      }
    })
    const kube = {
      ...createKubeMock({}),
      async getLaunchDarklyKeySecret() {
        throw new Error('should not fetch launchdarkly key')
      }
    }

    const env = await getServiceAiFeatureFlagEnvVars(preset, kube)

    expect(env.LAUNCHDARKLY_SDK_KEY).toBe('')
    expect(env.DEFAULT_FLAG_FALLBACKS).toBe(
      '{"release-ai-11224-allow-pipeline-interruption":true}'
    )
  })

  it('omits generated downstream service urls when dependencies are disabled', async () => {
    const preset = createPresetLoaderMock({
      ...createBasePresetValues(),
      serviceUxClientWebapp: { enabled: false },
      serviceUxReportGenerator: { enabled: false },
      serviceAiData: { enabled: false },
      serviceAiFeatureFlag: { enabled: false },
      serviceAiRelationalData: { enabled: false },
      serviceAiConnectionManager: { enabled: false },
      serviceAiWorkflow: { enabled: false },
      serviceAiLlm: { enabled: false },
      serviceAiClaim: { enabled: false },
      serviceAiExecutor: { enabled: false }
    })
    const kube = createKubeMock({
      connectionSecretKey: 'conn-secret',
      launchDarklyKeySecret: 'ld-key',
      openAiApiKey: 'openai-key',
      sendGridApiKey: 'sendgrid-key',
      vllmApiUrl: 'http://vllm.local'
    })

    const apiEnv = await getServiceUxApiWebappEnvVars(preset, kube)
    const gatewayEnv = await getServiceAiGatewayEnvVars(preset)
    const dataEnv = await getServiceAiDataEnvVars(preset, kube)
    const connectionEnv = await serviceAiConnectionManagerEnvVars(preset, kube)
    const workflowEnv = await serviceAiWorkflowEnvVars(preset, kube)
    const claimEnv = await serviceAiClaimEnvVars(preset)
    const executorEnv = await serviceAiExecutorEnvVars(preset, kube)
    const llmEnv = await serviceAiLlmEnvVars(preset, kube)

    for (const env of [
      apiEnv,
      gatewayEnv,
      dataEnv,
      connectionEnv,
      workflowEnv,
      claimEnv,
      executorEnv,
      llmEnv
    ]) {
      expect(
        Object.entries(env).filter(
          ([key, value]) => key.endsWith('_URL') && value === ''
        )
      ).toEqual([])
    }

    expect(apiEnv.APP_BASE_URL).toBeUndefined()
    expect(apiEnv.CLIENT_WEBAPP_REDIRECT_URL).toBeUndefined()
    expect(apiEnv.PDF_GENERATOR_URL).toBeUndefined()
    expect(gatewayEnv.RELATIONAL_DATA_SERVICE_URL).toBeUndefined()
    expect(claimEnv.RELATIONAL_DATA_SERVICE_URL).toBeUndefined()
    expect(executorEnv.RELATIONAL_DATA_SERVICE_URL).toBeUndefined()
    expect(llmEnv.DATA_SERVICE_URL).toBeUndefined()
  })

  it('wires cx-local service-ai-gateway to local connection-manager', async () => {
    const preset = createPresetLoaderMock(cxLocalPreset)

    const env = await getServiceAiGatewayEnvVars(preset)

    expect(env.CONNECTION_MANAGER_SERVICE_URL).toBe('http://localhost:8003')
  })

  it('uses cx-local preset connection-manager secret without kube lookup', async () => {
    const preset = createPresetLoaderMock(cxLocalPreset)
    const kube = {
      ...createKubeMock({}),
      async getConnectionSecretKey() {
        throw new Error('should not fetch remote connection secret')
      }
    }

    const env = await serviceAiConnectionManagerEnvVars(preset, kube)

    expect(env.CONNECTION_SECRET_KEY).toBe(
      'mZxU8aHvC9vJ5I7Q5O4kEY6gyEgf0kKzVQ7K0DPtN8U='
    )
  })

  it('builds service-ai-connection-manager env vars', async () => {
    const preset = createPresetLoaderMock(createBasePresetValues())
    const kube = createKubeMock({ connectionSecretKey: 'conn-secret' })

    const env = await serviceAiConnectionManagerEnvVars(preset, kube)

    expect(env).toMatchObject({
      PORT: '8003',
      DEBUG_PORT: '5680',
      DATA_SERVICE_URL: 'http://localhost:8002',
      RELATIONAL_DATA_SERVICE_URL: 'http://localhost:8010',
      CONNECTION_SECRET_KEY: 'conn-secret'
    })
  })

  it('builds service-ai-workflow env vars', async () => {
    const preset = createPresetLoaderMock(createBasePresetValues())
    const kube = createKubeMock({
      launchDarklyKeySecret: 'ld-key',
      openAiApiKey: 'openai-key'
    })

    const env = await serviceAiWorkflowEnvVars(preset, kube)

    expect(env.PORT).toBe('8004')
    expect(env.DEBUG_PORT).toBe('5681')
    expect(env.DEBUG).toBe('false')
    expect(env.DATA_SERVICE_URL).toBe('http://localhost:8002')
    expect(env.FEATURE_FLAG_SERVICE_URL).toBe('http://localhost:8011')
    expect(env.LLM_SERVICE_URL).toBe('http://localhost:8005')
    expect(env.LAUNCHDARKLY_SDK_KEY).toBe('ld-key')
    expect(env.CHAT_OPENAI_API_KEY).toBe('openai-key')
    expect(env.OPENAI_API_KEY).toBe('openai-key')
    expect(env.CSV_FILES_VOLUME_PATH).toBeTruthy()
  })

  it('builds service-ai-claim env vars with executor service url', async () => {
    const preset = createPresetLoaderMock(createBasePresetValues())

    const env = await serviceAiClaimEnvVars(preset)

    expect(env).toMatchObject({
      PORT: '8006',
      DEBUG_PORT: '5683',
      DATA_SERVICE_URL: 'http://localhost:8002',
      RELATIONAL_DATA_SERVICE_URL: 'http://localhost:8010',
      CONNECTIONS_SERVICE_URL: 'http://localhost:8003',
      EXECUTOR_SERVICE_URL: 'http://localhost:8007'
    })
  })

  it('builds service-ai-executor env vars from local dependencies and kube secrets', async () => {
    const preset = createPresetLoaderMock(createBasePresetValues())
    const kube = createKubeMock({
      launchDarklyKeySecret: 'ld-key',
      otelExporterOtlpEndpoint: 'http://otel.local:4317'
    })

    const env = await serviceAiExecutorEnvVars(preset, kube)

    expect(env).toMatchObject({
      PORT: '8007',
      DEBUG_PORT: '5684',
      DATA_SERVICE_URL: 'http://localhost:8002',
      RELATIONAL_DATA_SERVICE_URL: 'http://localhost:8010',
      CONNECTIONS_SERVICE_URL: 'http://localhost:8003',
      FEATURE_FLAG_SERVICE_URL: 'http://localhost:8011',
      WORKFLOW_SERVICE_URL: 'http://localhost:8004',
      REDIS_URL: 'redis://localhost:6379',
      OTEL_EXPORTER_OTLP_ENDPOINT: 'http://otel.local:4317',
      LAUNCHDARKLY_SDK_KEY: 'ld-key'
    })
    expect(env.ELASTIC_INDEX).toBeUndefined()
    expect(env.CORPUS_MAX_AGE_DAYS).toBeUndefined()
    expect(env.SERVICE_NAME).toBeUndefined()
    expect(env.AILEVATE_CUSTOMER_NAME).toBeUndefined()
    expect(env.AILEVATE_CUSTOMER_ENVIRONMENT).toBeUndefined()
    expect(env.AILEVATE_CUSTOMER_BUILD_ID).toBeUndefined()
  })

  it('builds service-ai-llm env vars', async () => {
    const preset = createPresetLoaderMock(createBasePresetValues())
    const kube = createKubeMock({
      vllmApiUrl: 'http://vllm.local',
      openAiApiKey: 'key-123'
    })

    const env = await serviceAiLlmEnvVars(preset, kube)

    expect(env).toMatchObject({
      PORT: '8005',
      DEBUG_PORT: '5682',
      DATA_SERVICE_URL: 'http://localhost:8002',
      VLLM_API_URL: 'http://vllm.local',
      CHAT_OPENAI_API_KEY: 'key-123',
      OPENAI_API_KEY: 'key-123'
    })
  })

  it('builds service-ai-llm env vars from local Ollama without kube fallback', async () => {
    const preset = createPresetLoaderMock({
      ...createBasePresetValues(),
      ollama: {
        enabled: 'localDocker',
        url: 'http://localhost:11434',
        model: 'qwen2.5:7b'
      }
    })
    const kube = {
      ...createKubeMock({}),
      async getVllmApiUrl() {
        throw new Error('should not fetch VLLM URL')
      },
      async getOpenAiApiKey() {
        throw new Error('should not fetch OpenAI key')
      }
    }

    const env = await serviceAiLlmEnvVars(preset, kube)

    expect(env).toMatchObject({
      VLLM_API_URL: 'http://localhost:11434/v1',
      CHAT_OPENAI_API_KEY: 'local',
      OPENAI_API_KEY: 'local',
      GPT_MODEL_NAME: 'qwen2.5:7b'
    })
  })

  it('offline preset app env generation avoids app-level kube getters', async () => {
    const preset = createPresetLoaderMock(offlinePreset)
    const kube = {
      ...createKubeMock({}),
      async getAllAkvSecrets() {
        return { 'es-password': 'seeded' }
      },
      async getAkvVaultName() {
        throw new Error('should not fetch AKV vault name')
      },
      async getConnectionSecretKey() {
        throw new Error('should not fetch connection secret')
      },
      async getSendGridApiKey() {
        throw new Error('should not fetch sendgrid key')
      },
      async getAgGridLicenseKey() {
        throw new Error('should not fetch ag-grid key')
      },
      async getLaunchDarklyKeySecret() {
        throw new Error('should not fetch launchdarkly key')
      },
      async getVllmApiUrl() {
        throw new Error('should not fetch VLLM URL')
      },
      async getOpenAiApiKey() {
        throw new Error('should not fetch OpenAI key')
      },
      async getOtelExporterOtlpEndpoint() {
        throw new Error('should not fetch OTEL endpoint')
      }
    }

    const localAkvEnv = await getLocalAkvEnvVars(preset, kube)
    const dataEnv = await getServiceAiDataEnvVars(preset, kube)
    const featureFlagEnv = await getServiceAiFeatureFlagEnvVars(preset, kube)
    const relationalEnv = await getServiceAiRelationalDataEnvVars(preset, kube)
    const gatewayEnv = await getServiceAiGatewayEnvVars(preset)
    const connectionEnv = await serviceAiConnectionManagerEnvVars(preset, kube)
    const workflowEnv = await serviceAiWorkflowEnvVars(preset, kube)
    const claimEnv = await serviceAiClaimEnvVars(preset)
    const executorEnv = await serviceAiExecutorEnvVars(preset, kube)
    const llmEnv = await serviceAiLlmEnvVars(preset, kube)
    const apiEnv = await getServiceUxApiWebappEnvVars(preset, kube)
    const clientEnv = await getServiceUxClientWebappEnvVars(preset, kube)

    expect(
      JSON.parse(localAkvEnv.LOCALAKV_SEED_SECRETS_JSON)['es-password']
    ).toBeDefined()
    expect(dataEnv.AKV_MODE).toBe('local')
    expect(dataEnv.FEATURE_FLAG_SERVICE_URL).toBe('http://localhost:8011')
    expect(featureFlagEnv.LAUNCHDARKLY_SDK_KEY).toBe('')
    expect(featureFlagEnv.DEFAULT_FLAG_FALLBACKS).toBe('{}')
    expect(relationalEnv).toEqual({})
    expect(gatewayEnv.RELATIONAL_DATA_SERVICE_URL).toBeUndefined()
    expect(connectionEnv.RELATIONAL_DATA_SERVICE_URL).toBeUndefined()
    expect(connectionEnv.CONNECTION_SECRET_KEY).toBe(
      'mZxU8aHvC9vJ5I7Q5O4kEY6gyEgf0kKzVQ7K0DPtN8U='
    )
    expect(workflowEnv.LAUNCHDARKLY_SDK_KEY).toBe('local')
    expect(workflowEnv.FEATURE_FLAG_SERVICE_URL).toBe('http://localhost:8011')
    expect(workflowEnv.CHAT_OPENAI_API_KEY).toBe('local')
    expect(workflowEnv.OPENAI_API_KEY).toBe('local')
    expect(workflowEnv.GPT_MODEL_NAME).toBe('qwen2.5:7b')
    expect(claimEnv.RELATIONAL_DATA_SERVICE_URL).toBeUndefined()
    expect(executorEnv.RELATIONAL_DATA_SERVICE_URL).toBeUndefined()
    expect(executorEnv.FEATURE_FLAG_SERVICE_URL).toBe('http://localhost:8011')
    expect(executorEnv.OTEL_EXPORTER_OTLP_ENDPOINT).toBe(
      'http://localhost:4317'
    )
    expect(llmEnv.VLLM_API_URL).toBe('http://localhost:11434/v1')
    expect(apiEnv.SEND_GRID_API_KEY).toBe('')
    expect(clientEnv.VITE_AG_GRID_LICENSE_KEY).toBe('')
  })

  it('offline relational preset enables only service-ai-relational-data', async () => {
    const preset = createPresetLoaderMock(offlineRelationalPreset)
    const kube = {
      ...createKubeMock({}),
      async getLaunchDarklyKeySecret() {
        throw new Error('should not fetch launchdarkly key')
      },
      async getAkvVaultName() {
        throw new Error('should not fetch AKV vault name')
      },
      async getOtelExporterOtlpEndpoint() {
        throw new Error('should not fetch OTEL endpoint')
      }
    }

    const dataEnv = await getServiceAiDataEnvVars(preset, kube)
    const featureFlagEnv = await getServiceAiFeatureFlagEnvVars(preset, kube)
    const relationalEnv = await getServiceAiRelationalDataEnvVars(preset, kube)

    expect(dataEnv).toEqual({})
    expect(featureFlagEnv.LAUNCHDARKLY_SDK_KEY).toBe('')
    expect(featureFlagEnv.DEFAULT_FLAG_FALLBACKS).toBe('{}')
    expect(relationalEnv.AKV_MODE).toBe('local')
    expect(relationalEnv.AKV_VAULT_NAME).toBe('local')
    expect(relationalEnv.OTEL_EXPORTER_OTLP_ENDPOINT).toBe(
      'http://localhost:4317'
    )
  })

  it('builds ux service env vars', async () => {
    const preset = createPresetLoaderMock(createBasePresetValues())
    const kube = createKubeMock({
      sendGridApiKey: 'sg-key',
      launchDarklyKeySecret: 'ld-key',
      agGridLicenseKey: 'ag-grid-license'
    })

    const apiEnv = await getServiceUxApiWebappEnvVars(preset, kube)
    const clientEnv = await getServiceUxClientWebappEnvVars(preset, kube)
    const onboardingEnv = await getServiceUxClientWebappOnboardingEnvVars(
      preset,
      kube
    )
    const reportEnv = await getServiceUxReportGeneratorEnvVars(preset)

    expect(apiEnv.PORT).toBe('3000')
    expect(apiEnv.APP_BASE_URL).toBe('http://localhost:5173/api')
    expect(clientEnv.VITE_AG_GRID_LICENSE_KEY).toBe('ag-grid-license')
    expect(onboardingEnv.VITE_AG_GRID_LICENSE_KEY).toBe('ag-grid-license')
    expect(reportEnv.PORT).toBe('4000')
  })

  it('prefers preset env overrides over kube-backed ux secrets', async () => {
    const preset = createPresetLoaderMock({
      ...createBasePresetValues(),
      serviceUxApiWebapp: {
        enabled: 'local',
        url: 'http://localhost:3000',
        envVars: {
          SEND_GRID_API_KEY: '',
          LAUNCHDARKLY_SDK_KEY: 'stub-ld'
        }
      },
      serviceUxClientWebapp: {
        enabled: 'local',
        url: 'http://localhost:5173',
        envVars: {
          VITE_AG_GRID_LICENSE_KEY: ''
        }
      },
      serviceUxClientWebappOnboarding: {
        enabled: 'local',
        url: 'http://localhost:5174',
        envVars: {
          VITE_AG_GRID_LICENSE_KEY: ''
        }
      }
    })
    const kube = {
      ...createKubeMock({}),
      async getSendGridApiKey() {
        throw new Error('should not fetch sendgrid key')
      },
      async getLaunchDarklyKeySecret() {
        throw new Error('should not fetch launchdarkly key')
      },
      async getAgGridLicenseKey() {
        throw new Error('should not fetch ag-grid key')
      }
    }

    const apiEnv = await getServiceUxApiWebappEnvVars(preset, kube)
    const clientEnv = await getServiceUxClientWebappEnvVars(preset, kube)
    const onboardingEnv = await getServiceUxClientWebappOnboardingEnvVars(
      preset,
      kube
    )

    expect(apiEnv.SEND_GRID_API_KEY).toBe('')
    expect(apiEnv.LAUNCHDARKLY_SDK_KEY).toBe('stub-ld')
    expect(clientEnv.VITE_AG_GRID_LICENSE_KEY).toBe('')
    expect(onboardingEnv.VITE_AG_GRID_LICENSE_KEY).toBe('')
  })

  it('returns empty env objects when service is disabled', async () => {
    const preset = createPresetLoaderMock({
      ...createBasePresetValues(),
      serviceAiData: { enabled: false },
      serviceUxReportGenerator: { enabled: false }
    })

    const dataEnv = await getServiceAiDataEnvVars(preset, createKubeMock({}))
    const reportEnv = await getServiceUxReportGeneratorEnvVars(preset)

    expect(dataEnv).toEqual({})
    expect(reportEnv).toEqual({})
  })

  it('does not fetch kube-backed values for kube port-forwarded services', async () => {
    const preset = createPresetLoaderMock({
      ...createBasePresetValues(),
      serviceUxApiWebapp: {
        enabled: 'kubePortForward',
        url: 'http://localhost:3000'
      }
    })
    const kube = {
      ...createKubeMock({}),
      async getSendGridApiKey() {
        throw new Error('should not fetch sendgrid key')
      },
      async getLaunchDarklyKeySecret() {
        throw new Error('should not fetch launchdarkly key')
      }
    }

    const env = await getServiceUxApiWebappEnvVars(preset, kube)

    expect(env).toEqual({})
  })
})
