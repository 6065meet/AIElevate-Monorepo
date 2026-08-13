/**
 * Generated Zod validator for execution_steps/entities/execution_step_statuses.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const executionStepStatuses = z
  .enum(['started', 'starting', 'success', 'failed', 'skipped', 'dispatched'])
  .describe(
    'Known execution step statuses. Open-ended to remain forward-compatible with statuses not yet listed here.'
  )
