import z from 'zod'
import { DateRangeSchema } from '../../utils/dates'
import { DashboardWelcomeKPIMessageTypeSchema } from './entities'

/**
 * Schema for the request body of the /kpi/welcome endpoint.
 */
export const DashboardWelcomeKpiGetRequestSchema = z.object({
  dateRange: DateRangeSchema,
  organizationIds: z.string().array().optional()
})

/**
 * Schema for the potential revenue data used in multiple message types.
 */
export const DashboardWelcomeKpiGetPotentialRevenueSchema = z.object({
  selectedDateRangeAmount: z.object({
    dateRange: DateRangeSchema,
    amount: z.number().optional()
  }),
  lastYearAmount: z.object({
    dateRange: DateRangeSchema,
    amount: z.number().optional()
  })
})

/**
 * Schemas of the different payloads for each message type.
 */

export const DashboardWelcomeKpiGetNoEhrConnectionSchema = z.object({
  messageType: z.literal(
    DashboardWelcomeKPIMessageTypeSchema.enum.no_ehr_connection
  ),
  data: z.object({})
})

export const DashboardWelcomeKpiGetHighestClaimSchema = z.object({
  messageType: z.literal(
    DashboardWelcomeKPIMessageTypeSchema.enum.highest_claim
  ),
  data: z.object({
    highestClaim: z
      .object({
        // Business claim number shown to users in the message text.
        claimId: z.string(),
        // Elasticsearch document id used to navigate to the claim detail page.
        claimEsId: z.string(),
        claimAmount: z.number()
      })
      .nullable(),
    potentialRevenue: DashboardWelcomeKpiGetPotentialRevenueSchema
  })
})

export const DashboardWelcomeKpiGetServicesDenialSchema = z.object({
  messageType: z.literal(
    DashboardWelcomeKPIMessageTypeSchema.enum.services_denial
  ),
  data: z.object({
    mostDeniedService: z
      .object({
        serviceCode: z.string(),
        count: z.number()
      })
      .nullable(),
    potentialRevenue: DashboardWelcomeKpiGetPotentialRevenueSchema
  })
})

export const DashboardWelcomeKpiGetHighestServiceSchema = z.object({
  messageType: z.literal(
    DashboardWelcomeKPIMessageTypeSchema.enum.highest_service
  ),
  data: z.object({
    highestService: z
      .object({
        // Business claim number shown to users in the message text.
        claimId: z.string(),
        // Elasticsearch document id used to navigate to the claim detail page.
        claimEsId: z.string(),
        procedureCode: z.string(),
        potentialAmount: z.number()
      })
      .nullable(),
    potentialRevenue: DashboardWelcomeKpiGetPotentialRevenueSchema
  })
})

export const DashboardWelcomeKpiGetHighConfidenceClaimsSchema = z.object({
  messageType: z.literal(
    DashboardWelcomeKPIMessageTypeSchema.enum.high_confidence_claims
  ),
  data: z.object({
    highConfidenceClaims: z
      .object({
        count: z.number()
      })
      .nullable(),
    potentialRevenue: DashboardWelcomeKpiGetPotentialRevenueSchema
  })
})

/**
 * Schema for the response of the /kpi/welcome endpoint.
 */
export const DashboardWelcomeKpiGetResponseSchema = z.discriminatedUnion(
  'messageType',
  [
    DashboardWelcomeKpiGetNoEhrConnectionSchema,
    DashboardWelcomeKpiGetHighestClaimSchema,
    DashboardWelcomeKpiGetServicesDenialSchema,
    DashboardWelcomeKpiGetHighestServiceSchema,
    DashboardWelcomeKpiGetHighConfidenceClaimsSchema
  ]
)
