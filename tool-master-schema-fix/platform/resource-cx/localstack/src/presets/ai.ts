import { definePreset } from '@/src/presets/helpers/definePreset'
import { services } from '@/src/presets/helpers/serviceCatalog'

/**
 * AI development preset — runs all AI services locally.
 *
 * Elasticsearch runs in-cluster (`platform-es-http`) and is reached via a
 * kube port-forward. Postgres is NOT in-cluster: it is an external Azure
 * managed instance, directly reachable, so services connect to its real AKV
 * host instead of a port-forward (there is no `platform-postgres` service to
 * forward — that attempt crash-looped with `services "platform-postgres" not
 * found`). CX services are not needed for AI development and are disabled by
 * omission.
 */
const presetDescription = [
  'Runs AI services locally, including service-ai-feature-flag, starts Redis',
  'locally, port-forwards Elasticsearch from the selected environment, and',
  'connects to external Azure Postgres using the real AKV host.'
].join(' ')

export default definePreset(
  {
    whenToUse: 'AI-service development without CX services',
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
