import { z } from 'zod'

export const PlatformEnvironmentSchema = z.enum(['dev', 'staging', 'test'])

export const KubeNamespaceSchema = z.enum(['front', 'ai', 'elastic'])

export const KubeContextSuffixSchema = z.enum(['elastic', 'platform'])

export const DefaultPresetName = z.enum(['default', 'local-es', 'cx', 'ai'])

export const PresetNameSchema = z.union([
  // default presets
  DefaultPresetName,
  // custom ones
  z
    .string()
    .regex(/^custom-.+$/, {
      message:
        'Custom preset names should be default ones (default, cx, ai) or must start with "custom-" (e.g. custom-my-preset)'
    })
])

export const ArgumentsSchema = z.object({
  env: PlatformEnvironmentSchema,
  preset: PresetNameSchema
})

export const ModeSchema = z.enum(['kubePortForward', 'localDocker', 'local'])

export const NodeServicePresetSchema = z.union([
  z.object({
    enabled: z.literal(false)
  }),
  z.object({
    enabled: z.literal(ModeSchema.enum.kubePortForward),
    url: z.string()
  }),
  z.object({
    enabled: z.literal(ModeSchema.enum.local),
    url: z.string()
  })
])

export const PythonServicePresetSchema = z.union([
  z.object({
    enabled: z.literal(false)
  }),
  z.object({
    enabled: z.literal(ModeSchema.enum.kubePortForward),
    url: z.string()
  }),
  z.object({
    enabled: z.literal(ModeSchema.enum.local),
    url: z.string(),
    debugPort: z.string()
  })
])

export const PresetSchema = z.object({
  platformEnvironment: PlatformEnvironmentSchema,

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

  // Redis
  redis: z.union([
    z.object({
      enabled: z.literal(false)
    }),
    z.object({
      enabled: z.literal(ModeSchema.enum.localDocker),
      url: z.string()
    })
  ]),

  // AKV
  akv: z.union([
    z.object({
      enabled: z.literal(false)
    }),
    z.object({
      enabled: z.literal(true),
      esUrl: z.string()
    })
  ]),

  // CX Services
  serviceUxClientWebapp: NodeServicePresetSchema,
  serviceUxApiWebapp: NodeServicePresetSchema,
  serviceUxReportGenerator: NodeServicePresetSchema,

  // AI Services
  serviceAiGateway: PythonServicePresetSchema,
  serviceAiData: PythonServicePresetSchema,
  serviceAiConnectionManager: PythonServicePresetSchema,
  serviceAiWorkflow: PythonServicePresetSchema,
  serviceAiLlm: PythonServicePresetSchema
})

export const EnvVarsSchema = z.record(z.string(), z.string())

export const ServicesSchema = z.enum([
  'platform-es-http',
  'service-ux-client-webapp',
  'service-ux-api-webapp',
  'service-ux-report-generator',
  'service-ai-gateway',
  'service-ai-data',
  'service-ai-connection-manager',
  'service-ai-workflow',
  'service-ai-llm'
])

export type PresetName = z.infer<typeof PresetNameSchema>
export type KubeNamespace = z.infer<typeof KubeNamespaceSchema>
export type KubeContextSuffix = z.infer<typeof KubeContextSuffixSchema>
export type PlatformEnvironment = z.infer<typeof PlatformEnvironmentSchema>
export type Arguments = z.infer<typeof ArgumentsSchema>
export type EsMode = z.infer<typeof ModeSchema>
export type NodeServicePreset = z.infer<typeof NodeServicePresetSchema>
export type PythonServicePreset = z.infer<typeof PythonServicePresetSchema>
export type Preset = z.infer<typeof PresetSchema>
export type ServiceName = z.infer<typeof ServicesSchema>
export type EnvVars = z.infer<typeof EnvVarsSchema>
