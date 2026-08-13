import { z } from 'zod'

const ServiceNameValues = [
  'platform-es-http',
  'platform-postgres',
  'localakv',
  'service-ux-client-webapp',
  'service-ux-client-webapp-onboarding',
  'service-ux-api-webapp',
  'service-ux-report-generator',
  'service-ai-gateway',
  'service-ai-feature-flag',
  'service-ai-data',
  'service-ai-relational-data',
  'service-ai-connection-manager',
  'service-ai-workflow',
  'service-ai-llm',
  'service-ai-claim',
  'service-ai-executor'
] as const

type ServiceNameValue = (typeof ServiceNameValues)[number]
const WaitForServiceNameValues = [
  'localakv',
  'ollama',
  'service-ux-client-webapp',
  'service-ux-client-webapp-onboarding',
  'service-ux-api-webapp',
  'service-ux-report-generator',
  'service-ai-gateway',
  'service-ai-feature-flag',
  'service-ai-data',
  'service-ai-relational-data',
  'service-ai-connection-manager',
  'service-ai-workflow',
  'service-ai-llm',
  'service-ai-claim',
  'service-ai-executor'
] as const
type WaitForServiceNameValue = (typeof WaitForServiceNameValues)[number]

export const PlatformEnvironmentSchema = z.enum([
  'dev',
  'staging',
  'test',
  'prod'
])
export const CustomerSchema = z.string().min(1)

export const KubeNamespaceSchema = z.enum(['front', 'ai', 'elastic'])

export const KubeContextSuffixSchema = z.enum(['elastic', 'platform'])

export const PresetNameSchema = z.string().min(1)

export const ArgumentsSchema = z.object({
  env: PlatformEnvironmentSchema,
  customer: CustomerSchema,
  preset: PresetNameSchema
})

export const ModeSchema = z.enum(['kubePortForward', 'localDocker', 'local'])
export const ServicesSchema = z.enum(ServiceNameValues)
export const WaitForServiceSchema = z.enum(WaitForServiceNameValues)

export const EnvVarsSchema = z.record(z.string(), z.string())

export const RedisSeedEntriesSchema = z.record(z.string(), z.string())
export const WaitForServicesSchema = z.array(WaitForServiceSchema)

export const NodeServiceProcessOptionsSchema = z.object({
  cwd: z.string().optional(),
  args: z.array(z.string()).optional()
})

export const NodeServiceProcessOptionsFactorySchema = z.custom<
  (
    port: string,
    debugPort?: string
  ) => z.infer<typeof NodeServiceProcessOptionsSchema>
>(value => typeof value === 'function', {
  message: 'processOptionsFactory must be a function'
})

export const PythonServiceProcessOptionsSchema = z.object({
  cwd: z.string().optional(),
  args: z.array(z.string()).optional()
})

export const PythonServiceProcessOptionsFactorySchema = z.custom<
  (
    port: string,
    debugPort?: string
  ) => z.infer<typeof PythonServiceProcessOptionsSchema>
>(value => typeof value === 'function', {
  message: 'processOptionsFactory must be a function'
})

export const NodeServicePresetSchema = z.union([
  z.object({
    // Disable this service entirely.
    enabled: z.literal(false)
  }),
  z.object({
    // Run this service through kubectl port-forward.
    enabled: z.literal(ModeSchema.enum.kubePortForward),
    // Base service URL used for local wiring/port extraction.
    url: z.string(),
    // Optional env var overrides merged into generated env.
    envVars: EnvVarsSchema.optional(),
    // Optional static process options for this service.
    processOptions: NodeServiceProcessOptionsSchema.optional()
  }),
  z.object({
    // Run this service as a local process.
    enabled: z.literal(ModeSchema.enum.local),
    // Enable Node inspector break mode via `npm run dev:brk`.
    debugBrk: z.boolean().optional(),
    // Optional number of local replicas to run.
    replicas: z.number().int().min(1).optional(),
    // Base service URL used for local wiring/port extraction.
    url: z.string(),
    // Optional env var overrides merged into generated env.
    envVars: EnvVarsSchema.optional(),
    // Optional service dependencies to wait for before starting the process.
    waitFor: WaitForServicesSchema.optional(),
    // Optional static process options for this service.
    processOptions: NodeServiceProcessOptionsSchema.optional(),
    // Optional dynamic process options computed from resolved replica ports.
    processOptionsFactory: NodeServiceProcessOptionsFactorySchema.optional()
  })
])

export const PythonServicePresetSchema = z.union([
  z.object({
    // Disable this service entirely.
    enabled: z.literal(false)
  }),
  z.object({
    // Run this service through kubectl port-forward.
    enabled: z.literal(ModeSchema.enum.kubePortForward),
    // Base service URL used for local wiring/port extraction.
    url: z.string(),
    // Optional env var overrides merged into generated env.
    envVars: EnvVarsSchema.optional(),
    // Optional static process options for this service.
    processOptions: PythonServiceProcessOptionsSchema.optional()
  }),
  z.object({
    // Run this service as a local process.
    enabled: z.literal(ModeSchema.enum.local),
    // Optional number of local replicas to run.
    replicas: z.number().int().min(1).optional(),
    // Base service URL used for local wiring/port extraction.
    url: z.string(),
    // Base debug port used by debugpy.
    debugPort: z.string(),
    // Optional env var overrides merged into generated env.
    envVars: EnvVarsSchema.optional(),
    // Optional service dependencies to wait for before starting the process.
    waitFor: WaitForServicesSchema.optional(),
    // Optional static process options for this service.
    processOptions: PythonServiceProcessOptionsSchema.optional(),
    // Optional dynamic process options computed from resolved replica ports.
    processOptionsFactory: PythonServiceProcessOptionsFactorySchema.optional()
  })
])

export const LocalAkvPresetSchema = z.union([
  z.object({
    enabled: z.literal(false)
  }),
  z.object({
    enabled: z.literal(ModeSchema.enum.local),
    url: z.string(),
    waitFor: WaitForServicesSchema.optional(),
    envVars: EnvVarsSchema.optional()
  })
])

export const OllamaPresetSchema = z.union([
  z.object({
    enabled: z.literal(false)
  }),
  z.object({
    enabled: z.literal(ModeSchema.enum.localDocker),
    url: z.string(),
    model: z.string(),
    envVars: EnvVarsSchema.optional()
  })
])

export const PresetSchema = z.object({
  whenToUse: z.string().min(1),
  description: z.string().min(1),

  // ElasticSearch
  elasticSearch: z.union([
    z.object({
      enabled: z.literal(false)
    }),
    z.object({
      enabled: z.literal(ModeSchema.enum.kubePortForward),
      localPort: z.string(),
      remotePort: z.string()
    }),
    z.object({
      enabled: z.literal(ModeSchema.enum.localDocker),
      localPort: z.string()
    })
  ]),

  // PostgreSQL
  postgres: z.union([
    z.object({
      enabled: z.literal(false)
    }),
    z.object({
      enabled: z.literal(ModeSchema.enum.kubePortForward),
      localPort: z.string(),
      remotePort: z.string()
    }),
    z.object({
      enabled: z.literal(ModeSchema.enum.localDocker),
      localPort: z.string()
    })
  ]),

  // Redis
  redis: z.union([
    z.object({
      enabled: z.literal(false)
    }),
    z.object({
      enabled: z.literal(ModeSchema.enum.localDocker),
      url: z.string(),
      seedEntries: RedisSeedEntriesSchema.optional(),
      envVars: EnvVarsSchema.optional()
    })
  ]),

  // LocalAKV
  localakv: LocalAkvPresetSchema,

  // Ollama
  ollama: OllamaPresetSchema,

  // CX Services
  serviceUxClientWebapp: NodeServicePresetSchema,
  serviceUxClientWebappOnboarding: NodeServicePresetSchema,
  serviceUxApiWebapp: NodeServicePresetSchema,
  serviceUxReportGenerator: NodeServicePresetSchema,

  // AI Services
  serviceAiGateway: PythonServicePresetSchema,
  serviceAiFeatureFlag: PythonServicePresetSchema,
  serviceAiData: PythonServicePresetSchema,
  serviceAiRelationalData: PythonServicePresetSchema,
  serviceAiConnectionManager: PythonServicePresetSchema,
  serviceAiWorkflow: PythonServicePresetSchema,
  serviceAiLlm: PythonServicePresetSchema,
  serviceAiClaim: PythonServicePresetSchema,
  serviceAiExecutor: PythonServicePresetSchema
})

export type PresetName = z.infer<typeof PresetNameSchema>
export type KubeNamespace = z.infer<typeof KubeNamespaceSchema>
export type KubeContextSuffix = z.infer<typeof KubeContextSuffixSchema>
export type PlatformEnvironment = z.infer<typeof PlatformEnvironmentSchema>
export type Customer = z.infer<typeof CustomerSchema>
export type Arguments = z.infer<typeof ArgumentsSchema>
export type EsMode = z.infer<typeof ModeSchema>
export type NodeServiceProcessOptions = z.infer<
  typeof NodeServiceProcessOptionsSchema
>
export type NodeServiceProcessOptionsFactory = z.infer<
  typeof NodeServiceProcessOptionsFactorySchema
>
export type PythonServiceProcessOptions = z.infer<
  typeof PythonServiceProcessOptionsSchema
>
export type PythonServiceProcessOptionsFactory = z.infer<
  typeof PythonServiceProcessOptionsFactorySchema
>
export type NodeServicePreset = z.infer<typeof NodeServicePresetSchema>
export type PythonServicePreset = z.infer<typeof PythonServicePresetSchema>
export type LocalAkvPreset = z.infer<typeof LocalAkvPresetSchema>
export type OllamaPreset = z.infer<typeof OllamaPresetSchema>
export type Preset = z.infer<typeof PresetSchema>
export type ServiceName = z.infer<typeof ServicesSchema>
export type WaitForServiceName = z.infer<typeof WaitForServiceSchema>
export type NonLocalAkvServiceName = Exclude<ServiceName, 'localakv'>
export type EnvVars = z.infer<typeof EnvVarsSchema>
export type RedisSeedEntries = z.infer<typeof RedisSeedEntriesSchema>
