/**
 * Generated Zod validator for claims/entities/service_dates.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const serviceDates = z
  .object({
    start: z
      .string()
      .datetime({ offset: true })
      .describe('Service start date/time (ISO 8601).'),
    end: z
      .string()
      .datetime({ offset: true })
      .describe('Service end date/time (ISO 8601).')
  })
  .describe('Service period window including start and end timestamps.')
