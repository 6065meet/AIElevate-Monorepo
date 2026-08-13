import { createPreset } from '@/src/presets/default'

/**
 * Minimal preset for CX development.
 * Runs CX services locally and port-forwards service-ai-gateway.
 */
const cxPreset = createPreset({
  platformEnvironment: 'dev',

  // ElasticSearch
  elasticSearch: {
    enabled: false
  },

  // Redis
  redis: {
    enabled: false
  },

  // AKV
  akv: {
    enabled: false
  },

  // Run CX Services locally

  serviceUxClientWebapp: {
    enabled: 'local',
    url: 'http://localhost:5173'
  },
  serviceUxApiWebapp: {
    enabled: 'local',
    url: 'http://localhost:3000'
  },
  serviceUxReportGenerator: {
    enabled: 'local',
    url: 'http://localhost:4000'
  },

  // Port-forward service-ai-gateway, others are proxied through it
  serviceAiGateway: {
    enabled: 'kubePortForward',
    url: 'http://localhost:8000'
  },
  serviceAiData: {
    enabled: false
  },
  serviceAiConnectionManager: {
    enabled: false
  },
  serviceAiWorkflow: {
    enabled: false
  },
  serviceAiLlm: {
    enabled: false
  }
})

export default cxPreset
