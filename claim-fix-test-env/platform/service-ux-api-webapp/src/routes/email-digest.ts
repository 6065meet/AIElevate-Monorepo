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
 *     summary: Get email digest schedulers
 *     description: Retrieve a list of email digest schedulers with pagination, filtering, and sorting support
 *     tags:
 *       - Email Digest - Schedulers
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
 *         description: Successfully retrieved email digest schedulers
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/EmailDigestSchedulers'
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
    summary: 'Get email digest schedulers',
    query: {
      schema:
        EmailDigestDomain.validators.EmailDigestSchedulersGetListParamsSchema,
      description: 'Query parameters for retrieving schedulers list'
    },
    response: {
      description: 'Return email digest schedulers list',
      schema:
        EmailDigestDomain.validators.EmailDigestSchedulersGetResponseSchema,
      parsingStrategy: 'filter'
    },
    loggerMessages: {
      onSuccess: 'Retrieved email digest schedulers',
      onError: 'Failed to get email digest schedulers'
    }
  })(async ({ query, locals, send, userContext }) => {
    const result = await locals.environment.emailDigestController.getSchedulers(
      query,
      userContext
    )
    send(result)
  })
)

/**
 * @swagger
 * /email-digest/schedulers:
 *   post:
 *     summary: Create a new scheduler
 *     description: Create a new email digest scheduler with automatic crontab generation
 *     tags:
 *       - Email Digest - Schedulers
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - email_subject
 *               - recipients
 *               - start_on
 *               - frequency
 *               - status
 *             properties:
 *               title:
 *                 type: string
 *               email_subject:
 *                 type: string
 *               recipients:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: email
 *               start_on:
 *                 type: string
 *                 format: date-time
 *               frequency:
 *                 type: string
 *                 enum: [daily, weekly, monthly, quarterly]
 *               status:
 *                 type: string
 *                 enum: [active, inactive]
 *     responses:
 *       200:
 *         description: Scheduler created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/EmailDigestSchedulers'
 */
router.post(
  '/schedulers',
  withValidators({
    method: 'post',
    path: '/email-digest/schedulers',
    summary: 'Create a new scheduler',
    body: {
      schema:
        EmailDigestDomain.validators.EmailDigestSchedulersCreateRequestSchema,
      description: 'Scheduler data to create'
    },
    response: {
      description: 'Created scheduler',
      schema: EmailDigestDomain.validators.EmailDigestSchedulersSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully created scheduler',
      onError: 'Failed to create scheduler'
    }
  })(async ({ body, locals, userContext, send }) => {
    const result =
      await locals.environment.emailDigestController.createScheduler(
        body,
        userContext
      )
    send(result)
  })
)

/**
 * @swagger
 * /email-digest/schedulers/{schedulerId}:
 *   get:
 *     summary: Get a single scheduler
 *     description: Retrieve detailed information for a specific scheduler by ID
 *     tags:
 *       - Email Digest - Schedulers
 *     parameters:
 *       - in: path
 *         name: schedulerId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: The unique identifier of the scheduler
 *     responses:
 *       200:
 *         description: Scheduler retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/EmailDigestSchedulers'
 *       404:
 *         description: Scheduler not found
 */
router.get(
  '/schedulers/:schedulerId',
  withValidators({
    method: 'get',
    path: '/email-digest/schedulers/:schedulerId',
    summary: 'Get a single scheduler',
    params: {
      schema: EmailDigestDomain.validators.EmailDigestSchedulersParamsSchema,
      description: 'Path parameters'
    },
    response: {
      description: 'Scheduler details',
      schema: EmailDigestDomain.validators.EmailDigestSchedulersSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved scheduler',
      onError: 'Failed to get scheduler'
    }
  })(async ({ params, locals, userContext, send }) => {
    const result = await locals.environment.emailDigestController.getScheduler(
      params.schedulerId,
      userContext
    )
    send(result)
  })
)

/**
 * @swagger
 * /email-digest/schedulers/{schedulerId}:
 *   put:
 *     summary: Update a scheduler
 *     description: Update an existing email digest scheduler (partial update supported)
 *     tags:
 *       - Email Digest - Schedulers
 *     parameters:
 *       - in: path
 *         name: schedulerId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: The unique identifier of the scheduler
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *               email_subject:
 *                 type: string
 *               recipients:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: email
 *               start_on:
 *                 type: string
 *                 format: date-time
 *               frequency:
 *                 type: string
 *                 enum: [daily, weekly, monthly, quarterly]
 *               status:
 *                 type: string
 *                 enum: [active, inactive]
 *     responses:
 *       200:
 *         description: Scheduler updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/EmailDigestSchedulers'
 *       404:
 *         description: Scheduler not found
 */
router.put(
  '/schedulers/:schedulerId',
  withValidators({
    method: 'put',
    path: '/email-digest/schedulers/:schedulerId',
    summary: 'Update a scheduler',
    params: {
      schema: EmailDigestDomain.validators.EmailDigestSchedulersParamsSchema,
      description: 'Path parameters'
    },
    body: {
      schema:
        EmailDigestDomain.validators.EmailDigestSchedulersUpdateRequestSchema,
      description: 'Scheduler fields to update'
    },
    response: {
      description: 'Updated scheduler',
      schema: EmailDigestDomain.validators.EmailDigestSchedulersSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully updated scheduler',
      onError: 'Failed to update scheduler'
    }
  })(async ({ params, body, locals, userContext, send }) => {
    const result =
      await locals.environment.emailDigestController.updateScheduler(
        params.schedulerId,
        body,
        userContext
      )
    send(result)
  })
)

/**
 * @swagger
 * /email-digest/schedulers/{schedulerId}:
 *   delete:
 *     summary: Delete a scheduler
 *     description: Delete an email digest scheduler
 *     tags:
 *       - Email Digest - Schedulers
 *     parameters:
 *       - in: path
 *         name: schedulerId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: The unique identifier of the scheduler
 *     responses:
 *       200:
 *         description: Scheduler deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *       404:
 *         description: Scheduler not found
 */
router.delete(
  '/schedulers/:schedulerId',
  withValidators({
    method: 'delete',
    path: '/email-digest/schedulers/:schedulerId',
    summary: 'Delete a scheduler',
    params: {
      schema: EmailDigestDomain.validators.EmailDigestSchedulersParamsSchema,
      description: 'Path parameters'
    },
    response: {
      description: 'Delete confirmation',
      schema:
        EmailDigestDomain.validators.EmailDigestSchedulersDeleteResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully deleted scheduler',
      onError: 'Failed to delete scheduler'
    }
  })(async ({ params, locals, userContext, send }) => {
    const result =
      await locals.environment.emailDigestController.deleteScheduler(
        params.schedulerId,
        userContext
      )
    send(result)
  })
)

/**
 * @swagger
 * /email-digest/reports:
 *   get:
 *     summary: Get email digest reports
 *     description: Retrieve a list of generated email digest reports with pagination, filtering, and sorting support
 *     tags:
 *       - Email Digest - Reports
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
 *         description: Successfully retrieved email digest reports
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/EmailDigestReports'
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
    summary: 'Get email digest reports',
    query: {
      schema: EmailDigestDomain.validators.EmailDigestReportsGetListParamsSchema
    },
    response: {
      description: 'Return email digest reports list',
      schema: EmailDigestDomain.validators.EmailDigestReportsGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Retrieved email digest reports',
      onError: 'Failed to get email digest reports'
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
