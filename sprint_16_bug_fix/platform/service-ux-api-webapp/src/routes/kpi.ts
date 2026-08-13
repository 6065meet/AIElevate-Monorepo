import { Router } from 'express'
import { z } from 'zod'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireAuth } from '../middlewares/requireAuth'

const router = Router()

router.use(requireAuth)

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

/**
 * @swagger
 * /kpi/welcome:
 *   post:
 *     summary: Get KPI results for the welcome message
 *     tags:
 *       - KPI
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               dateRange:
 *                 type: object
 *                 properties:
 *                   start:
 *                     type: string
 *                     format: date
 *                   end:
 *                     type: string
 *                     format: date
 *               organizationIds:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Successful response
 *         content:
 *           application/json:
 *             schema:
 *               oneOf:
 *                 - type: object
 *                   properties:
 *                     messageType:
 *                       type: string
 *                       enum: [no_ehr_connection]
 *                     data:
 *                       type: object
 *                       description: Empty object for this message type
 *                 - type: object
 *                   properties:
 *                     messageType:
 *                       type: string
 *                       enum: [highest_claim]
 *                     data:
 *                       type: object
 *                       properties:
 *                         highestClaim:
 *                           type: object
 *                           nullable: true
 *                           properties:
 *                             claimId:
 *                               type: string
 *                             claimAmount:
 *                               type: number
 *                         potentialRevenue:
 *                           type: object
 *                           properties:
 *                             lastMonthAmount:
 *                               type: object
 *                               properties:
 *                                 dateRange:
 *                                   type: object
 *                                   properties:
 *                                     start:
 *                                       type: string
 *                                       format: date-time
 *                                     end:
 *                                       type: string
 *                                       format: date-time
 *                                 amount:
 *                                   type: number
 *                             lastYearAmount:
 *                               type: object
 *                               properties:
 *                                 dateRange:
 *                                   type: object
 *                                   properties:
 *                                     start:
 *                                       type: string
 *                                       format: date-time
 *                                     end:
 *                                       type: string
 *                                       format: date-time
 *                                 amount:
 *                                   type: number
 *                 - type: object
 *                   properties:
 *                     messageType:
 *                       type: string
 *                       enum: [denied_services_summary]
 *                     data:
 *                       type: object
 *                       description: Empty object for this message type
 *                 - type: object
 *                   properties:
 *                     messageType:
 *                       type: string
 *                       enum: [highest_service]
 *                     data:
 *                       type: object
 *                       description: Empty object for this message type
 *                 - type: object
 *                   properties:
 *                     messageType:
 *                       type: string
 *                       enum: [high_confidence_claims]
 *                     data:
 *                       type: object
 *                       description: Empty object for this message type
 */

router.post(
  '/welcome',
  withValidators({
    method: 'post',
    path: '/kpi/welcome',
    summary: 'Get KPI results for the welcome message',
    query: {
      schema: z.object({
        messageType:
          DashboardDomain.validators.DashboardWelcomeKPIMessageTypeSchema.optional()
      })
    },
    body: {
      schema: DashboardDomain.validators.DashboardWelcomeKpiGetRequestSchema
    },
    response: {
      description: 'Return welcome KPI data for dashboard',
      schema: DashboardDomain.validators.DashboardWelcomeKpiGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved welcome KPI data',
      onError: 'Error retrieving welcome KPI data'
    }
  })(async ({ query, body, send, locals }) => {
    const organizationIds =
      await locals.environment.organizationService.validateOrgId(
        body.organizationIds
      )

    const welcomeKpi = await locals.environment.kpiController.getWelcomeKPI(
      organizationIds,
      body.dateRange,
      {
        // allow to force a specific message type for testing purposes
        messageType: query?.messageType
      }
    )

    send(welcomeKpi)
  })
)

/**
 * @swagger
 * /kpi/{kpi}:
 *   post:
 *     summary: Get KPI results
 *     tags:
 *       - KPI
 *     parameters:
 *       - in: path
 *         name: kpi
 *         required: true
 *         description: The KPI to retrieve
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               dateRange:
 *                 type: object
 *                 properties:
 *                   start:
 *                     type: string
 *                     format: date
 *                   end:
 *                     type: string
 *                     format: date
 *               comparison:
 *                 type: object
 *                 properties:
 *                   start:
 *                     type: string
 *                     format: date
 *                   end:
 *                     type: string
 *                     format: date
 *               series:
 *                 type: object
 *                 properties:
 *                   groupBy:
 *                     type: string
 *                     enum: [payer]
 *               operation:
 *                 type: string
 *                 enum: [sum, avg]
 *               organizationIds:
 *                 type: array
 *                 items:
 *                   type: string
 *               breakdown:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Successful response
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 currentValue:
 *                   type: object
 *                   properties:
 *                     unit:
 *                       type: string
 *                     value:
 *                       type: number
 *                 comparisonValue:
 *                   type: object
 *                   properties:
 *                     unit:
 *                       type: string
 *                     value:
 *                       type: number
 *                 chartData:
 *                   type: object
 *                   properties:
 *                     data:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           key:
 *                             type: string
 *                           value:
 *                             type: number
 *                 breakdownData:
 *                   type: object
 *                   properties:
 *                      data:
 *                        type: array
 *                        items:
 *                          type: object
 *                          properties:
 *                            key:
 *                              type: string
 *                            value:
 *                              type: number
 */
router.post(
  '/:kpi',
  withValidators({
    method: 'post',
    path: '/kpi/:kpi',
    summary: 'Get KPI results',
    params: {
      schema: z.object({
        kpi: DashboardDomain.validators.KpiSchema
      })
    },
    body: {
      schema: DashboardDomain.validators.DashboardKpiGetRequestSchema
    },
    response: {
      schema: DashboardDomain.validators.DashboardKpiGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved KPI data',
      onError: 'Error retrieving KPI data'
    }
  })(async ({ params, body, send, locals }) => {
    const result = await locals.environment.kpiController.getKPIResults(
      params.kpi,
      body
    )
    send(result)
  })
)

export { router as kpiRouter }
