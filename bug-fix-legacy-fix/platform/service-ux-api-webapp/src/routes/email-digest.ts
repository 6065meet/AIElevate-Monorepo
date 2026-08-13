import { Router } from 'express'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireAuth } from '@/src/middlewares/requireAuth'

const router = Router()

router.use(requireAuth)

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

/**
 * @swagger
 * /email-digest/schedulers:
 *   get:
 *     summary: Get daily digest schedulers
 *     description: Retrieve a list of daily digest schedulers with pagination, filtering, and sorting support
 *     tags:
 *       - Daily Digest
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number for pagination
 *       - in: query
 *         name: pageSize
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 20
 *         description: Number of items per page
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search term to filter schedulers
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *         description: Field to sort by (e.g., title, startOn, frequency, status)
 *       - in: query
 *         name: sortOrder
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: asc
 *         description: Sort order
 *     responses:
 *       200:
 *         description: Successfully retrieved daily digest schedulers
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/EmailDigestScheduler'
 *                 pagination:
 *                   type: object
 *                   properties:
 *                     page:
 *                       type: integer
 *                     pageSize:
 *                       type: integer
 *                     total:
 *                       type: integer
 */
router.get(
  '/schedulers',
  withValidators({
    method: 'get',
    path: '/email-digest/schedulers',
    summary: 'Get daily digest schedulers',
    query: {
      schema:
        EmailDigestDomain.validators.EmailDigestSchedulersGetListParamsSchema
    },
    response: {
      description: 'Return daily digest schedulers list',
      schema:
        EmailDigestDomain.validators.EmailDigestSchedulersGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Retrieved daily digest schedulers',
      onError: 'Failed to get daily digest schedulers'
    }
  })(async ({ locals, send }) => {
    // TODO: Implement controller method to fetch schedulers from ES
    // const result = await locals.environment.emailDigestController.getSchedulers(locals.query)
    // send(result)

    // Placeholder response
    send({
      data: [],
      metadata: {
        pagination: {
          type: 'offset',
          page: 1,
          size: 20,
          total: 0,
          totalPages: 0,
          hasMore: false
        }
      }
    })
  })
)

/**
 * @swagger
 * /email-digest/reports:
 *   get:
 *     summary: Get daily digest reports
 *     description: Retrieve a list of generated daily digest reports with pagination, filtering, and sorting support
 *     tags:
 *       - Daily Digest
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number for pagination
 *       - in: query
 *         name: pageSize
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 20
 *         description: Number of items per page
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search term to filter reports
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *         description: Field to sort by (e.g., title, generatedAt, schedulerId)
 *       - in: query
 *         name: sortOrder
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *         description: Sort order
 *       - in: query
 *         name: schedulerId
 *         schema:
 *           type: string
 *         description: Filter reports by scheduler ID
 *     responses:
 *       200:
 *         description: Successfully retrieved daily digest reports
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/EmailDigestReport'
 *                 pagination:
 *                   type: object
 *                   properties:
 *                     page:
 *                       type: integer
 *                     pageSize:
 *                       type: integer
 *                     total:
 *                       type: integer
 */
router.get(
  '/reports',
  withValidators({
    method: 'get',
    path: '/email-digest/reports',
    summary: 'Get daily digest reports',
    query: {
      schema: EmailDigestDomain.validators.EmailDigestReportsGetListParamsSchema
    },
    response: {
      description: 'Return daily digest reports list',
      schema: EmailDigestDomain.validators.EmailDigestReportsGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Retrieved daily digest reports',
      onError: 'Failed to get daily digest reports'
    }
  })(async ({ locals, send }) => {
    // TODO: Implement controller method to fetch reports from ES
    // const result = await locals.environment.emailDigestController.getReports(locals.query)
    // send(result)

    // Placeholder response
    send({
      data: [],
      metadata: {
        pagination: {
          type: 'offset',
          page: 1,
          size: 20,
          total: 0,
          totalPages: 0,
          hasMore: false
        }
      }
    })
  })
)

export { router as emailDigestRouter }
