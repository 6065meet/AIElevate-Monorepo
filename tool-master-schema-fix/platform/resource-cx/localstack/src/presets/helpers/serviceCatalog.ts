import type { WaitForServiceName } from '@/src/types'

/**
 * Canonical default values for every service in the localstack ecosystem.
 *
 * This catalog is the SINGLE source of truth for URLs, ports, debug ports,
 * process options, and base configuration. It never sets `enabled` — that
 * decision belongs to each preset.
 *
 * To add a new service: add its entry here, then reference it from any
 * preset that should run it via the `services` spread.
 */
export const services = {
  // ── Infrastructure ──────────────────────────────────────────────

  elasticSearch: {
    kubePortForward: {
      localPort: '9200',
      remotePort: '9200'
    },
    localDocker: {
      localPort: '9200'
    }
  },

  postgres: {
    kubePortForward: {
      localPort: '5432',
      remotePort: '5432'
    },
    localDocker: {
      localPort: '5432'
    }
  },

  redis: {
    localDocker: {
      url: 'redis://localhost:6379',
      seedEntries: {
        'service-ai-data:local:default:startup:bootstrap:unknown-build:status':
          '{"status": "complete", "error": null}',
        'service-ai-data:local:default:startup:bootstrap:unknown-build:ready':
          '1',
        'service-ai-data:local:default:startup:elastic:unknown-build:status':
          '{"status": "complete", "error": null}',
        'service-ai-data:local:default:startup:elastic:unknown-build:ready': '1'
      } as Record<string, string>,
      envVars: {
        REDIS_URL: 'redis://localhost:6379'
      } as Record<string, string>
    }
  },

  ollama: {
    localDocker: {
      url: 'http://localhost:11434',
      model: 'qwen2.5:7b',
      envVars: {
        OLLAMA_MODEL: 'qwen2.5:7b'
      } as Record<string, string>
    }
  },

  localakv: {
    local: {
      url: 'http://localhost:3700',
      /** Shared AKV seed secrets used by most presets. */
      baseEnvVars: {
        ES_ADMIN_EMAIL: 'changeme@ailevate.com',
        ES_USER: 'elastic',
        ES_PASSWORD: 'elastic_password',
        ES_URL: 'http://localhost:9200',
        ES_HTTP_CA: '',
        POSTGRES_HOST: 'localhost',
        POSTGRES_PORT: '5432',
        POSTGRES_USER: 'relational_user',
        POSTGRES_PASSWORD: 'relational_password',
        POSTGRES_DATABASE: 'relational_db'
      } as Record<string, string>
    }
  },

  // ── CX Services (Node) ──────────────────────────────────────────

  serviceUxClientWebapp: {
    url: 'http://localhost:5173'
  },

  serviceUxClientWebappOnboarding: {
    url: 'http://localhost:5174',
    processOptions: {
      cwd: '../../service-ux-client-webapp',
      args: ['run', 'dev:onboarding']
    }
  },

  serviceUxApiWebapp: {
    url: 'http://localhost:3000'
  },

  serviceUxReportGenerator: {
    url: 'http://localhost:4000'
  },

  // ── AI Services (Python) ────────────────────────────────────────

  serviceAiGateway: {
    url: 'http://localhost:8000',
    debugPort: '5678'
  },

  serviceAiFeatureFlag: {
    url: 'http://localhost:8011',
    debugPort: '5686'
  },

  serviceAiData: {
    url: 'http://localhost:8002',
    debugPort: '5679',
    waitFor: ['localakv'] as WaitForServiceName[],
    envVars: {
      AKV_MODE: 'local',
      LOCAL_AKV_BASE_URL: 'http://localhost:3700',
      REDIS_KEY_PREFIX: 'service-ai-data:local:default'
    } as Record<string, string>
  },

  serviceAiRelationalData: {
    url: 'http://localhost:8010',
    debugPort: '5685',
    waitFor: ['localakv'] as WaitForServiceName[]
  },

  serviceAiConnectionManager: {
    url: 'http://localhost:8003',
    debugPort: '5680'
  },

  serviceAiWorkflow: {
    url: 'http://localhost:8004',
    debugPort: '5681'
  },

  serviceAiLlm: {
    url: 'http://localhost:8005',
    debugPort: '5682'
  },

  serviceAiClaim: {
    url: 'http://localhost:8006',
    debugPort: '5683'
  },

  serviceAiExecutor: {
    url: 'http://localhost:8007',
    debugPort: '5684',
    processOptionsFactory: (port: string, debugPort?: string) => ({
      args: [
        'run',
        'python',
        '-m',
        'debugpy',
        '--listen',
        `0.0.0.0:${debugPort}`,
        '-m',
        'uvicorn',
        'app.main_api:app',
        '--reload',
        '--host',
        '0.0.0.0',
        '--port',
        port
      ]
    })
  }
}
