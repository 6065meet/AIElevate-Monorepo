import { definePreset } from '@/src/presets/helpers/definePreset'
import { services } from '@/src/presets/helpers/serviceCatalog'
import type { Preset } from '@/src/types'

/**
 * Default preset — runs all services locally.
 *
 * Elasticsearch runs in-cluster (`platform-es-http`) and is reached via a kube
 * port-forward. Postgres is NOT in-cluster: it is an external Azure managed
 * instance, directly reachable, so services connect to its real AKV host
 * instead of a port-forward (there is no `platform-postgres` service to
 * forward — that attempt crash-looped with `services "platform-postgres" not
 * found`).
 */
const presetDescription = [
  'Runs all app services locally, including service-ai-feature-flag, against',
  'selected-environment Elasticsearch and external Azure Postgres, starts',
  'Redis locally, port-forwards',
  'Elasticsearch, and seeds LocalAKV from AKV.'
].join(' ')

export default definePreset(
  {
    whenToUse: 'Broad local CX and AI development with remote data stores',
    description: presetDescription
  },
  () => ({
    elasticSearch: {
      enabled: 'kubePortForward',
      ...services.elasticSearch.kubePortForward
    },
    // Postgres is an external Azure managed instance reached directly via the
    // real host from AKV — do not run a (nonexistent) kube port-forward.
    postgres: { enabled: false },
    redis: { enabled: 'localDocker', ...services.redis.localDocker },
    localakv: {
      enabled: 'local',
      url: services.localakv.local.url,
      // This preset connects to the REAL platform-es-http (via port-forward) and
      // the REAL external Azure Postgres, so their credentials AND the Postgres
      // host must come from Azure Key Vault (seeded via getAllAkvSecrets). We
      // intentionally do NOT spread baseEnvVars here: its
      // ES_USER/ES_PASSWORD/POSTGRES_* are local-Docker values that would clobber
      // the real AKV secrets, causing auth failures. We override only the ES
      // connection endpoint to the local port-forward and force ES_HTTP_CA empty
      // (verify_certs off — the real ES cert's SAN does not match `localhost`).
      // Postgres host/port are left untouched so services reach Azure directly.
      envVars: {
        ES_URL: 'https://localhost:9200',
        ES_HTTP_CA: ''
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
      ...services.serviceAiFeatureFlag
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

/**
 * @deprecated Use `definePreset` from `@/src/presets/helpers/definePreset` instead.
 * Kept for backward compatibility during migration.
 */
export function createPreset(_partialPreset: Partial<Preset>): Preset {
  throw new Error(
    'createPreset() has been removed. Use definePreset() from @/src/presets/helpers/definePreset instead.'
  )
}
