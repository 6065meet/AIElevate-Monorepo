/**
 * Generated Zod validator for claims/entities/service.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { adjustment } from './adjustment'
import { coverage } from './coverage'
import { diagnosis } from './diagnosis'
import { paymentBreakdown } from './payment_breakdown'
import { procedure } from './procedure'
import { serviceDates } from './service_dates'
import { serviceRecommendation } from './service_recommendation'

export const service = z
  .object({
    id: z
      .string()
      .describe(
        'Service line identifier corresponding to the 837 service line.'
      ),
    dates: serviceDates,
    payment: paymentBreakdown,
    diagnosis: z
      .array(diagnosis)
      .describe('Diagnoses attached to this service line.'),
    procedure: procedure,
    adjustments: z
      .array(adjustment)
      .describe(
        'Adjudication adjustments applied to this service line (CARC/RARC).'
      )
      .optional(),
    coverage: coverage.optional(),
    recommendation: serviceRecommendation.optional()
  })
  .describe(
    'Claim service line details including procedure, diagnosis, and adjudication info.'
  )
