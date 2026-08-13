import { createPreset } from '@/src/presets/default'

/**
 * Minimal preset for AI development.
 * Inherits from default preset but disables CX services, as they are not needed for AI development.
 */
const aiPreset = createPreset({
  platformEnvironment: 'dev',

  // Don't run CX services, they are not needed for AI development

  serviceUxClientWebapp: {
    enabled: false
  },
  serviceUxApiWebapp: {
    enabled: false
  },
  serviceUxReportGenerator: {
    enabled: false
  }
})

export default aiPreset
