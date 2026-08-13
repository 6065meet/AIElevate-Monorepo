import type { StartOptions } from 'pm2'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ElasticSearchStartOptionsBuilder } from '../src/libs/startOptionsBuilder/ElasticSearchStartOptionsBuilder'
import { HaproxyReplicaLoadBalancerStartOptionsBuilder } from '../src/libs/startOptionsBuilder/HaproxyReplicaLoadBalancerStartOptionsBuilder'
import { LocalAkvStartOptionsBuilder } from '../src/libs/startOptionsBuilder/LocalAkvStartOptionsBuilder'
import { NodeJsServiceStartOptionsBuilder } from '../src/libs/startOptionsBuilder/NodeJsServiceStartOptionsBuilder'
import { OllamaStartOptionsBuilder } from '../src/libs/startOptionsBuilder/OllamaStartOptionsBuilder'
import { PostgreSqlStartOptionsBuilder } from '../src/libs/startOptionsBuilder/PostgreSqlStartOptionsBuilder'
import { PythonServiceStartOptionsBuilder } from '../src/libs/startOptionsBuilder/PythonServiceStartOptionsBuilder'
import { RedisStartOptionsBuilder } from '../src/libs/startOptionsBuilder/RedisStartOptionsBuilder'
import { createPresetLoaderMock } from './helpers'

describe('start option builders', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    delete process.env.SERVICE_UX_API_WEBAPP_PORT
    delete process.env.SERVICE_AI_DATA_PORT
    delete process.env.SERVICE_AI_DATA_DEBUG_PORT
    delete process.env.SERVICE_AI_FEATURE_FLAG_DEFAULT_FLAG_FALLBACKS
  })

  it('builds node replicas with +100 stepping and ignores SERVICE_* PORT override', () => {
    process.env.SERVICE_UX_API_WEBAPP_PORT = '9999'

    const preset = createPresetLoaderMock({})
    const builder = new NodeJsServiceStartOptionsBuilder(preset)

    const warnSpy = vi
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined)

    const apps = builder.build(
      'service-ux-api-webapp',
      {
        enabled: 'local',
        url: 'http://localhost:3000',
        replicas: 2
      },
      {}
    )

    expect(apps).toHaveLength(2)
    expect(apps[0].name).toBe('ux-api-webapp-1')
    expect(apps[1].name).toBe('ux-api-webapp-2')
    expect(apps[0].env?.PORT).toBe('3100')
    expect(apps[1].env?.PORT).toBe('3200')
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('Ignoring SERVICE_* override')
    )
  })

  it('builds python replicas with processOptionsFactory using computed ports', () => {
    const preset = createPresetLoaderMock({})
    const builder = new PythonServiceStartOptionsBuilder(preset)

    const apps = builder.build(
      'service-ai-data',
      {
        enabled: 'local',
        url: 'http://localhost:8002',
        debugPort: '5679',
        replicas: 2,
        processOptionsFactory: (port: string, debugPort?: string) => ({
          args: [
            'run',
            'python',
            '--port',
            port,
            '--listen',
            `0.0.0.0:${debugPort}`
          ]
        })
      },
      {}
    )

    expect(apps).toHaveLength(2)
    expect(apps[0].name).toBe('ai-data-1')
    expect(apps[0].env?.PORT).toBe('8102')
    expect(apps[0].env?.DEBUG_PORT).toBe('5779')
    expect(apps[1].env?.PORT).toBe('8202')
    expect(apps[1].env?.DEBUG_PORT).toBe('5879')
    expect(apps[0].args).toEqual([
      'run',
      'python',
      '--port',
      '8102',
      '--listen',
      '0.0.0.0:5779'
    ])
  })

  it('merges python preset env vars into local process env', () => {
    const preset = createPresetLoaderMock({})
    const builder = new PythonServiceStartOptionsBuilder(preset)

    const apps = builder.build(
      'service-ai-data',
      {
        enabled: 'local',
        url: 'http://localhost:8002',
        debugPort: '5679',
        envVars: {
          REDIS_KEY_PREFIX: 'service-ai-data:local:test-user'
        }
      },
      { REDIS_URL: 'redis://localhost:6379' }
    )

    expect(apps).toHaveLength(1)
    expect(apps[0].env).toMatchObject({
      PORT: '8002',
      DEBUG_PORT: '5679',
      REDIS_URL: 'redis://localhost:6379',
      REDIS_KEY_PREFIX: 'service-ai-data:local:test-user'
    })
  })

  it('applies service-ai-feature-flag shell env overrides', () => {
    process.env.SERVICE_AI_FEATURE_FLAG_DEFAULT_FLAG_FALLBACKS =
      '{"release-ai-11224-allow-pipeline-interruption":true}'
    const preset = createPresetLoaderMock({})
    const builder = new PythonServiceStartOptionsBuilder(preset)

    const apps = builder.build(
      'service-ai-feature-flag',
      {
        enabled: 'local',
        url: 'http://localhost:8011',
        debugPort: '5686'
      },
      { DEFAULT_FLAG_FALLBACKS: '{}' }
    )

    expect(apps).toHaveLength(1)
    expect(apps[0].name).toBe('ai-feature-flag')
    expect(apps[0].env?.DEFAULT_FLAG_FALLBACKS).toBe(
      '{"release-ai-11224-allow-pipeline-interruption":true}'
    )
  })

  it('waits for preset-defined dependencies before starting ai-data', () => {
    const preset = createPresetLoaderMock({
      localakv: { enabled: 'local', url: 'http://localhost:3700' }
    })
    const builder = new PythonServiceStartOptionsBuilder(preset)

    const apps = builder.build(
      'service-ai-data',
      {
        enabled: 'local',
        url: 'http://localhost:8002',
        debugPort: '5679',
        waitFor: ['localakv']
      },
      {
        REDIS_URL: 'redis://localhost:6379'
      }
    )

    expect(apps).toHaveLength(1)
    expect(apps[0].script).toBe('sh')
    expect(apps[0].args?.[0]).toBe('-c')
    expect(apps[0].args?.[1]).toContain('http://localhost:3700')
    expect(apps[0].args?.[1]).toContain('node:net')
    expect(apps[0].args?.[1]).toContain('\ndo\n')
    expect(apps[0].args?.[1]).not.toContain('do;')
    expect(apps[0].args?.[1]).toContain('exec')
    expect(apps[0].args?.[1]).toContain('poetry')
    expect(apps[0].env).toMatchObject({
      PORT: '8002',
      DEBUG_PORT: '5679'
    })
  })

  it('creates haproxy process for replicated services and uses base frontend port', () => {
    const builder = new HaproxyReplicaLoadBalancerStartOptionsBuilder()
    const replicaApps: StartOptions[] = [
      { name: 'ai-data-1', env: { PORT: '8102' } },
      { name: 'ai-data-2', env: { PORT: '8202' } }
    ]

    const apps = builder.build(replicaApps)

    expect(apps).toHaveLength(1)
    expect(apps[0].name).toBe('ai-data-lb')
    expect(apps[0].env?.PORT).toBe('8002')
    expect(apps[0].args?.[1]).toContain('balance random')
  })

  it('throws when replica port pattern is inconsistent for haproxy generation', () => {
    const builder = new HaproxyReplicaLoadBalancerStartOptionsBuilder()
    const invalidReplicaApps: StartOptions[] = [
      { name: 'ai-data-1', env: { PORT: '8102' } },
      { name: 'ai-data-2', env: { PORT: '8302' } }
    ]

    expect(() => builder.build(invalidReplicaApps)).toThrow(
      'Invalid replica port pattern'
    )
  })

  it('builds redis and elasticsearch local docker options', () => {
    const preset = createPresetLoaderMock({
      redis: {
        enabled: 'localDocker',
        url: 'redis://localhost:6379',
        seedEntries: {
          'feature:flag': 'enabled for dev',
          'demo:user:id': '123'
        },
        envVars: { REDIS_APPENDONLY: 'yes' }
      },
      elasticSearch: { enabled: 'localDocker', localPort: '9201' }
    })

    const redisApps = new RedisStartOptionsBuilder(preset).build()
    const esApps = new ElasticSearchStartOptionsBuilder(preset).build()

    expect(redisApps).toHaveLength(1)
    expect(redisApps[0].env?.REDIS_PORT).toBe('6379')
    expect(redisApps[0].env?.REDIS_COMMANDER_PORT).toBe('6380')
    expect(redisApps[0].env?.REDIS_SEED_ENTRIES).toContain(
      'ZmVhdHVyZTpmbGFn ZW5hYmxlZCBmb3IgZGV2'
    )
    expect(redisApps[0].env?.REDIS_SEED_ENTRIES).toContain(
      'ZGVtbzp1c2VyOmlk MTIz'
    )
    expect(redisApps[0].env?.REDIS_APPENDONLY).toBe('yes')
    expect(redisApps[0].args?.[1]).toContain('trap "docker compose')
    expect(redisApps[0].autorestart).toBe(false)

    expect(esApps).toHaveLength(1)
    expect(esApps[0].name).toBe('elasticsearch-local')
    expect(esApps[0].args?.[1]).toContain(
      'docker volume create localstack-elasticsearch-data'
    )
    expect(esApps[0].args?.[1]).toContain('down --remove-orphans')
    expect(esApps[0].args?.[1]).not.toContain('down --remove-orphans -v')
  })

  it('builds postgresql local docker options', () => {
    const preset = createPresetLoaderMock({
      postgres: { enabled: 'localDocker', localPort: '5432' }
    })

    const apps = new PostgreSqlStartOptionsBuilder(preset).build()

    expect(apps).toHaveLength(1)
    expect(apps[0].name).toBe('postgresql-local')
    expect(apps[0].script).toBe('sh')
    expect(apps[0].env?.PG_PORT).toBe('5432')
  })

  it('builds ollama local docker options', () => {
    const preset = createPresetLoaderMock({
      ollama: {
        enabled: 'localDocker',
        url: 'http://localhost:11434',
        model: 'qwen2.5:7b'
      }
    })

    const apps = new OllamaStartOptionsBuilder(preset).build()

    expect(apps).toHaveLength(1)
    expect(apps[0].name).toBe('ollama-local')
    expect(apps[0].script).toBe('sh')
    expect(apps[0].env?.OLLAMA_PORT).toBe('11434')
    expect(apps[0].env?.OLLAMA_MODEL).toBe('qwen2.5:7b')
    expect(apps[0].args?.[1]).toContain('docker-compose.ollama.yml')
    expect(apps[0].args?.[1]).toContain('trap "docker compose')
    expect(apps[0].autorestart).toBe(false)
  })

  it('builds empty postgresql options when disabled', () => {
    const preset = createPresetLoaderMock({
      postgres: { enabled: false }
    })

    const apps = new PostgreSqlStartOptionsBuilder(preset).build()

    expect(apps).toHaveLength(0)
  })

  it('builds postgresql kube port-forward options', () => {
    const preset = createPresetLoaderMock({
      postgres: {
        enabled: 'kubePortForward',
        localPort: '5432',
        remotePort: '5432'
      }
    })

    const apps = new PostgreSqlStartOptionsBuilder(preset).build()

    expect(apps).toHaveLength(1)
    expect(apps[0].name).toBe('postgresql-port-forward')
    expect(apps[0].script).toBe('kubectl')
    expect(apps[0].env?.PG_PORT).toBe('5432')
  })

  it('builds localakv process with merged env', () => {
    const preset = createPresetLoaderMock({})
    const builder = new LocalAkvStartOptionsBuilder(preset)

    const apps = builder.build(
      {
        enabled: 'local',
        url: 'http://localhost:3700',
        envVars: {
          EXTRA: 'from-preset'
        }
      },
      { PORT: '3700' }
    )

    expect(apps).toHaveLength(1)
    expect(apps[0].name).toBe('localakv')
    expect(apps[0].env).toMatchObject({ PORT: '3700', EXTRA: 'from-preset' })
  })

  it('builds service-ai-executor with the main_api uvicorn entrypoint', () => {
    const preset = createPresetLoaderMock({
      serviceAiExecutor: {
        enabled: 'local',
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
    })
    const builder = new PythonServiceStartOptionsBuilder(preset)

    const apps = builder.build(
      'service-ai-executor',
      preset.getValue('serviceAiExecutor'),
      {}
    )

    expect(apps).toHaveLength(1)
    expect(apps[0].name).toBe('ai-executor')
    expect(apps[0].env).toMatchObject({
      PORT: '8007',
      DEBUG_PORT: '5684'
    })
    expect(apps[0].args).toEqual([
      'run',
      'python',
      '-m',
      'debugpy',
      '--listen',
      '0.0.0.0:5684',
      '-m',
      'uvicorn',
      'app.main_api:app',
      '--reload',
      '--host',
      '0.0.0.0',
      '--port',
      '8007'
    ])
  })
})
