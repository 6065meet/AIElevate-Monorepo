import z from 'zod'

/**
 * Zod schema for leader lease document
 */
export const LeaderLeaseSchema = z.object({
  service: z
    .string()
    .describe(
      'Service identifier (e.g., "service-ux-api-webapp", "service-ux-report-generator")'
    ),
  leaderId: z.string().describe('Unique identifier for the current leader pod'),
  hostname: z.string().describe('Hostname or pod name of the leader'),
  acquiredAt: z
    .string()
    .datetime()
    .describe('Timestamp when leadership was acquired'),
  lastRenewedAt: z
    .string()
    .datetime()
    .describe('Timestamp of last heartbeat/renewal'),
  expiresAt: z.string().datetime().describe('Timestamp when the lease expires'),
  leadershipGeneration: z
    .number()
    .describe('Number of times leadership has changed hands')
})
