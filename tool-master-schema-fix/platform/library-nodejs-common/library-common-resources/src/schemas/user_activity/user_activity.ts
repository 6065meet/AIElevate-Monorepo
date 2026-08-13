/**
 * Generated Zod validator for user_activity/user_activity.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const userActivity = z
  .object({
    event_type: z.enum(['user_login', 'claims_viewed', 'file_837_downloaded']),
    user_id: z.string().optional(),
    occurred_at: z.string().datetime({ offset: true }),
    request_id: z.string().optional(),
    organization_ids: z.array(z.string()).optional(),
    claim_id: z.string().optional(),
    auth_method: z
      .enum(['microsoft', 'magic_link', 'saml', 'unknown'])
      .optional(),
    source: z.string().optional()
  })
  .describe(
    'Tracks user interaction events used by email digest and usage analytics widgets.'
  )
