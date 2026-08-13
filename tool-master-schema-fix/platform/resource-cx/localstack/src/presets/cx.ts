import { definePreset } from '@/src/presets/helpers/definePreset'
import { services } from '@/src/presets/helpers/serviceCatalog'

/**
 * CX development preset — runs CX services locally, port-forwards service-ai-gateway.
 * No infrastructure, no AI services besides the gateway proxy.
 */
const presetDescription = [
  'Runs CX services locally against the selected remote AI environment and',
  'port-forwards service-ai-gateway; does not start local infrastructure or',
  'other AI services.'
].join(' ')

export default definePreset(
  {
    whenToUse: 'CX-only frontend/API development',
    description: presetDescription
  },
  () => ({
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

    serviceAiGateway: {
      enabled: 'kubePortForward',
      url: services.serviceAiGateway.url
    }
  })
)
