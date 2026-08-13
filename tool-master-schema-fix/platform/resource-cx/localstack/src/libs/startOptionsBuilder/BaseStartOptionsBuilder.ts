import type { StartOptions } from 'pm2'
import { match } from 'ts-pattern'
import { DockerOptionsHelper } from '@/src/libs/helpers/DockerOptionsHelper'
import {
  type KubeAccessor,
  KubeClusterHelper
} from '@/src/libs/helpers/KubeClusterHelper'
import type { PresetAccessor } from '@/src/libs/helpers/PresetLoader'
import type {
  EnvVars,
  LocalAkvPreset,
  NodeServicePreset,
  OllamaPreset,
  PythonServicePreset,
  ServiceName,
  WaitForServiceName
} from '@/src/types'
import type { PresetWithOptionalProcessOptions, ProcessOptions } from './types'

/**
 * Escape a string so it can be safely embedded as one shell argument.
 */
function quoteShellArgument(value: string): string {
  return `'${value.replaceAll("'", `'"'"'`)}'`
}

type StartCommand = {
  script: string
  args: string[]
}

export abstract class BaseStartOptionsBuilder {
  protected _dockerOptionsHelper: DockerOptionsHelper
  protected _kubeClusterHelper: KubeAccessor

  constructor(
    protected _presetLoader: PresetAccessor,
    kubeClusterHelper?: KubeAccessor
  ) {
    this._dockerOptionsHelper = new DockerOptionsHelper()
    this._kubeClusterHelper =
      kubeClusterHelper ??
      new KubeClusterHelper(
        this._presetLoader.platformEnvironment,
        this._presetLoader.customer
      )
  }

  get emptyStartOptions() {
    return [] as StartOptions[]
  }

  /**
   * A helper method to shorten service names by removing the 'service-' prefix, if present.
   * Useful for pm2 logs.
   */
  getShorterServiceName(serviceName: string) {
    return serviceName.replace('service-', '')
  }

  /**
   * Extract service-specific overrides from process.env.
   * Example: SERVICE_UX_API_WEBAPP_CRON_ENABLED -> CRON_ENABLED
   */
  getCustomEnvVars(serviceName: ServiceName): EnvVars {
    const servicePrefix = `${serviceName.toUpperCase().replaceAll('-', '_')}_`
    const customEnvVars: EnvVars = {}

    for (const [key, value] of Object.entries(process.env)) {
      if (!key.startsWith(servicePrefix) || value === undefined) {
        continue
      }

      const envVarName = key.slice(servicePrefix.length)

      if (!envVarName) {
        continue
      }

      customEnvVars[envVarName] = value
    }

    return customEnvVars
  }

  /**
   * Removes shell overrides that can break replica port allocation.
   */
  protected sanitizeReplicaEnvOverrides(
    serviceName: ServiceName,
    customEnvVars: EnvVars,
    replicaCount: number
  ): EnvVars {
    if (replicaCount <= 1) {
      return customEnvVars
    }

    const sanitizedEnvVars = { ...customEnvVars }
    const forbiddenKeys = ['PORT', 'DEBUG_PORT']

    for (const key of forbiddenKeys) {
      if (sanitizedEnvVars[key] === undefined) {
        continue
      }

      delete sanitizedEnvVars[key]
      console.warn(
        `[localstack] Ignoring SERVICE_* override for ${serviceName} (${key}) because replicas=${replicaCount} requires computed per-replica ports.`
      )
    }

    return sanitizedEnvVars
  }

  /**
   * Warns when custom process args bind ports that differ from computed replica ports.
   */
  protected warnIfReplicaArgsPortMismatch(
    serviceName: string,
    args: string[] | undefined,
    expectedPort: string,
    expectedDebugPort?: string
  ): void {
    if (!args || args.length === 0) {
      return
    }

    for (let index = 0; index < args.length; index += 1) {
      const token = args[index]
      const next = args[index + 1]

      if (
        token === '--port' &&
        typeof next === 'string' &&
        next !== expectedPort
      ) {
        console.warn(
          `[localstack] ${serviceName} uses --port ${next} but computed replica port is ${expectedPort}.`
        )
      }

      if (
        token === '--listen' &&
        typeof next === 'string' &&
        expectedDebugPort
      ) {
        const separatorIndex = next.lastIndexOf(':')
        const listenPort =
          separatorIndex >= 0 ? next.slice(separatorIndex + 1) : next

        if (listenPort !== expectedDebugPort) {
          console.warn(
            `[localstack] ${serviceName} uses --listen ${next} but computed replica debug port is ${expectedDebugPort}.`
          )
        }
      }
    }
  }

  /**
   * Merges process options from preset and explicit runtime overrides.
   * Runtime values always take precedence.
   */
  protected mergeProcessOptions<TProcessOptions extends ProcessOptions>(
    preset: PresetWithOptionalProcessOptions<TProcessOptions>,
    runtimeProcessOptions: TProcessOptions
  ): TProcessOptions {
    return {
      ...(preset.enabled === false ? {} : (preset.processOptions ?? {})),
      ...runtimeProcessOptions
    }
  }

  /**
   * Resolves process options for a replica using static options, optional factory,
   * and runtime overrides (runtime always wins).
   */
  protected resolveReplicaProcessOptions<
    TProcessOptions extends ProcessOptions
  >(
    preset: PresetWithOptionalProcessOptions<TProcessOptions>,
    port: string,
    debugPort: string | undefined,
    runtimeProcessOptions: TProcessOptions
  ): TProcessOptions {
    if (preset.enabled === false) {
      return runtimeProcessOptions
    }

    const factoryOptions = preset.processOptionsFactory?.(port, debugPort) ?? {}

    return {
      ...(preset.processOptions ?? {}),
      ...factoryOptions,
      ...runtimeProcessOptions
    }
  }

  /**
   * Returns the desired replica count (minimum 1).
   */
  protected getReplicaCount(replicas?: number): number {
    if (!replicas || replicas < 1) {
      return 1
    }

    return Math.floor(replicas)
  }

  /**
   * Computes a replica-specific port using +100 steps.
   * Example: 8002 -> 8102 -> 8202.
   */
  protected getReplicaPort(basePort: string, replicaIndex: number): string {
    const parsed = Number.parseInt(basePort, 10)
    if (Number.isNaN(parsed)) {
      return basePort
    }

    return String(parsed + replicaIndex * 100)
  }

  /**
   * Resolves replica-specific service/debug ports using the shared offset strategy.
   * When multiple replicas are used, index 0 starts at +100 to reserve base port for LB.
   */
  protected getReplicaPortAllocation(
    baseServicePort: string,
    replicaIndex: number,
    replicaCount: number,
    baseDebugPort?: string
  ): {
    servicePort: string
    debugPort?: string
  } {
    const replicaPortOffset = replicaCount > 1 ? replicaIndex + 1 : replicaIndex

    return {
      servicePort: this.getReplicaPort(baseServicePort, replicaPortOffset),
      debugPort: baseDebugPort
        ? this.getReplicaPort(baseDebugPort, replicaPortOffset)
        : undefined
    }
  }

  /**
   * Builds a deterministic PM2 process name for replicas.
   */
  protected getReplicaProcessName(
    baseName: string,
    replicaIndex: number,
    replicaCount: number
  ): string {
    if (replicaCount <= 1) {
      return baseName
    }

    return `${baseName}-${replicaIndex + 1}`
  }

  /**
   * Wrap a process command with readiness waits for preset-defined dependencies.
   */
  protected wrapCommandWithWaitFor(
    waitFor: WaitForServiceName[] | undefined,
    command: string[]
  ): StartCommand {
    if (!waitFor || waitFor.length === 0) {
      return {
        script: command[0],
        args: command.slice(1)
      }
    }

    const waitCommands = waitFor.map(serviceName => {
      const waitUrl = this.getWaitForServiceUrl(serviceName)
      return [
        `until node -e 'const net = require("node:net"); const url = new URL(process.argv[1]); const port = Number(url.port || (url.protocol === "https:" ? 443 : 80)); const socket = net.connect({ host: url.hostname, port }); socket.on("connect", () => { socket.end(); process.exit(0); }); socket.on("error", () => process.exit(1)); setTimeout(() => { socket.destroy(); process.exit(1); }, 1000);' ${quoteShellArgument(waitUrl)}`,
        'do',
        '  sleep 1',
        'done'
      ].join('\n')
    })

    return {
      script: 'sh',
      args: [
        '-c',
        [
          ...waitCommands,
          `exec ${command.map(quoteShellArgument).join(' ')}`
        ].join('\n')
      ]
    }
  }

  /**
   * Resolve a wait-for dependency to a reachable URL.
   */
  private getWaitForServiceUrl(serviceName: WaitForServiceName): string {
    const preset = this.getWaitForServicePreset(serviceName)

    if (preset.enabled === false) {
      throw new Error(`Cannot wait for disabled service "${serviceName}".`)
    }

    return preset.url
  }

  /**
   * Resolve the preset entry for a wait-for dependency.
   */
  private getWaitForServicePreset(
    serviceName: WaitForServiceName
  ): LocalAkvPreset | OllamaPreset | NodeServicePreset | PythonServicePreset {
    return match(serviceName)
      .with('localakv', () => this._presetLoader.getValue('localakv'))
      .with('ollama', () => this._presetLoader.getValue('ollama'))
      .with('service-ux-client-webapp', () =>
        this._presetLoader.getValue('serviceUxClientWebapp')
      )
      .with('service-ux-client-webapp-onboarding', () =>
        this._presetLoader.getValue('serviceUxClientWebappOnboarding')
      )
      .with('service-ux-api-webapp', () =>
        this._presetLoader.getValue('serviceUxApiWebapp')
      )
      .with('service-ux-report-generator', () =>
        this._presetLoader.getValue('serviceUxReportGenerator')
      )
      .with('service-ai-gateway', () =>
        this._presetLoader.getValue('serviceAiGateway')
      )
      .with('service-ai-feature-flag', () =>
        this._presetLoader.getValue('serviceAiFeatureFlag')
      )
      .with('service-ai-data', () =>
        this._presetLoader.getValue('serviceAiData')
      )
      .with('service-ai-relational-data', () =>
        this._presetLoader.getValue('serviceAiRelationalData')
      )
      .with('service-ai-connection-manager', () =>
        this._presetLoader.getValue('serviceAiConnectionManager')
      )
      .with('service-ai-workflow', () =>
        this._presetLoader.getValue('serviceAiWorkflow')
      )
      .with('service-ai-llm', () => this._presetLoader.getValue('serviceAiLlm'))
      .with('service-ai-claim', () =>
        this._presetLoader.getValue('serviceAiClaim')
      )
      .with('service-ai-executor', () =>
        this._presetLoader.getValue('serviceAiExecutor')
      )
      .exhaustive()
  }
}
