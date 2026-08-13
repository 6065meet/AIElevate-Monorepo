/**
 * Generated Zod validator for executions/entities/execution_statuses.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const executionStatuses = z
  .enum([
    'queued',
    'started',
    'running',
    'interrupt_requested',
    'success',
    'failed',
    'interrupted',
    'skipped',
    'partial_success'
  ])
  .describe('Allowed top-level execution lifecycle statuses.')
