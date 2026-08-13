import type { KubeAccessor } from '@/src/libs/helpers/KubeClusterHelper'
import type { PresetAccessor } from '@/src/libs/helpers/PresetLoader'
import { definePreset } from '@/src/presets/helpers/definePreset'
import type {
  NodeServicePreset,
  NonLocalAkvServiceName,
  PlatformEnvironment,
  Preset,
  PythonServicePreset
} from '../src/types'

export function createPresetLoaderMock(
  values: Partial<Preset>,
  platformEnvironment: PlatformEnvironment = 'dev',
  customer = 'ailevate'
): PresetAccessor {
  const presetConfiguration = definePreset(
    {
      whenToUse: 'Test workflow.',
      description: 'Test preset.'
    },
    () => values
  )

  return {
    platformEnvironment,
    customer,
    getValue<K extends keyof Preset>(name: K, defaultValue?: Preset[K]) {
      const value = presetConfiguration[name] ?? defaultValue

      if (!value) {
        throw new Error(`Preset variable "${String(name)}" is not defined.`)
      }

      return value
    },
    getUrl(servicePreset: NodeServicePreset | PythonServicePreset) {
      if (servicePreset.enabled === false) {
        return ''
      }

      return servicePreset.url ?? ''
    }
  }
}

export function createKubeMock(vars: Record<string, string>): KubeAccessor {
  return {
    async getVars() {
      return {
        elasticContext: vars.elasticContext ?? '',
        platformContext: vars.platformContext ?? '',
        akvVaultName: vars.akvVaultName ?? '',
        akvEsUser: vars.akvEsUser ?? '',
        akvEsPassword: vars.akvEsPassword ?? '',
        connectionSecretKey: vars.connectionSecretKey ?? '',
        sendGridApiKey: vars.sendGridApiKey ?? '',
        agGridLicenseKey: vars.agGridLicenseKey ?? '',
        launchDarklyKeySecret: vars.launchDarklyKeySecret ?? '',
        vllmApiUrl: vars.vllmApiUrl ?? '',
        openAiApiKey: vars.openAiApiKey ?? '',
        otelExporterOtlpEndpoint: vars.otelExporterOtlpEndpoint ?? '',
        ailevateCustomerName: vars.ailevateCustomerName ?? '',
        ailevateCustomerEnvironment: vars.ailevateCustomerEnvironment ?? '',
        ailevateCustomerBuildId: vars.ailevateCustomerBuildId ?? ''
      }
    },
    async getAllAkvSecrets() {
      return Object.fromEntries(
        Object.entries(vars).map(([key, value]) => [key, String(value ?? '')])
      )
    },
    async getAkvVaultName() {
      return vars.akvVaultName ?? ''
    },
    async getConnectionSecretKey() {
      return vars.connectionSecretKey ?? ''
    },
    async getSendGridApiKey() {
      return vars.sendGridApiKey ?? ''
    },
    async getAgGridLicenseKey() {
      return vars.agGridLicenseKey ?? ''
    },
    async getLaunchDarklyKeySecret() {
      return vars.launchDarklyKeySecret ?? ''
    },
    async getVllmApiUrl() {
      return vars.vllmApiUrl ?? ''
    },
    async getOpenAiApiKey() {
      return vars.openAiApiKey ?? ''
    },
    async getOtelExporterOtlpEndpoint() {
      return vars.otelExporterOtlpEndpoint ?? ''
    },
    buildKubePortForwardArgs(
      service: NonLocalAkvServiceName,
      localPort: string,
      remotePort?: string
    ): string[] {
      return [
        'port-forward',
        `svc/${service}`,
        `${localPort}:${remotePort ?? localPort}`
      ]
    }
  }
}
