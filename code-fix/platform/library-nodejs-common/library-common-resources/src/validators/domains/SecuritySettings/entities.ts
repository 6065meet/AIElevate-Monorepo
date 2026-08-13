import { z } from 'zod'

export const SecuritySettingsSchema = z.object({
  domainSettings: z.discriminatedUnion('active', [
    z.object({
      active: z.literal(true),
      domains: z
        .object({
          domain: z.string().min(1),
          description: z.string().min(1),
          createdAt: z.string()
        })
        .array()
    }),
    z.object({
      active: z.literal(false),
      domains: z
        .object({
          domain: z.string(),
          description: z.string(),
          createdAt: z.string()
        })
        .array()
    })
  ]),
  ipSettings: z.discriminatedUnion('active', [
    z.object({
      active: z.literal(true),
      ips: z
        .object({
          ip: z.union([z.ipv4(), z.ipv6()]),
          description: z.string().min(1),
          createdAt: z.string()
        })
        .array()
    }),
    z.object({
      active: z.literal(false),
      ips: z
        .object({
          ip: z.string(),
          description: z.string(),
          createdAt: z.string()
        })
        .array()
    })
  ])
})
