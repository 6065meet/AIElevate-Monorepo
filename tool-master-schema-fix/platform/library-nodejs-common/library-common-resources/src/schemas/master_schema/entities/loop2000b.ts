/**
 * Generated Zod validator for master_schema/entities/loop2000b.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { patient } from './loop2000b/patient'
import { payer } from './loop2000b/payer'
import { subscriber } from './loop2000b/subscriber'

export const loop2000B = z
  .object({
    patient: patient.optional(),
    payer: payer.optional(),
    subscriber: subscriber.optional()
  })
  .describe('Loop2000B')
