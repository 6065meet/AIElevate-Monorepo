/**
 * Generated Zod validator for ux_api_cron/ux_api_cron_leader_lease.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const uxApiCronLeaderLease = z
  .object({
    service: z
      .string()
      .describe(
        "Service identifier (e.g., 'service-ux-api-webapp', 'service-ux-report-generator')"
      ),
    leaderId: z
      .string()
      .describe('Unique identifier for the leader pod (UUID)'),
    hostname: z.string().describe('Hostname or pod name of the leader'),
    acquiredAt: z
      .string()
      .datetime({ offset: true })
      .describe('ISO 8601 timestamp when leadership was first acquired'),
    lastRenewedAt: z
      .string()
      .datetime({ offset: true })
      .describe('ISO 8601 timestamp of the last lease renewal'),
    expiresAt: z
      .string()
      .datetime({ offset: true })
      .describe('ISO 8601 timestamp when the lease expires'),
    leadershipGeneration: z
      .number()
      .int()
      .gte(1)
      .describe('Monotonically increasing counter for leadership changes')
  })
  .describe(
    'Tracks leader election for cron job execution across distributed pods. Each service maintains its own leader lease to manage independent scaling and job scheduling.'
  )
