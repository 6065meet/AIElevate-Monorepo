import { Router } from 'express'
import {
  NotFoundError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { CronDomain } from '@/library-common-resources/validators/domains/Cron'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireAuth } from '@/src/middlewares/requireAuth'

const router = Router()

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

router.use(requireAuth)

/**
 * @swagger
 * /cron-jobs:
 *   get:
 *     summary: List all cron jobs
 *     description: Retrieve all registered cron jobs with their status and job IDs
 *     tags:
 *       - Cron Jobs
 *     responses:
 *       200:
 *         description: Cron jobs retrieved successfully
 */
router.get(
  '/',
  withValidators({
    method: 'get',
    path: '/cron-jobs',
    summary: 'Get cron jobs list',
    response: {
      description: 'List of registered cron jobs',
      schema: CronDomain.validators.CronJobsGetResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved cron jobs',
      onError: 'Failed to retrieve cron jobs'
    }
  })(async ({ locals, send }) => {
    const jobs = locals.environment.cronService.getJobsStatus()
    send(jobs)
  })
)

/**
 * @swagger
 * /cron-jobs/{jobId}/run:
 *   post:
 *     summary: Trigger a cron job immediately
 *     description: Execute a registered cron job on-demand by its job ID
 *     tags:
 *       - Cron Jobs
 *     parameters:
 *       - in: path
 *         name: jobId
 *         required: true
 *         schema:
 *           type: string
 *         description: Cron job identifier
 *     responses:
 *       200:
 *         description: Cron job execution triggered successfully
 *       404:
 *         description: Cron job not found
 */
router.post(
  '/:jobId/run',
  withValidators({
    method: 'post',
    path: '/cron-jobs/:jobId/run',
    summary: 'Run cron job immediately',
    params: {
      schema: CronDomain.validators.CronJobRunParamsSchema,
      description: 'Path parameters'
    },
    response: {
      description: 'Cron job trigger response',
      schema: CronDomain.validators.CronJobRunResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully triggered cron job execution',
      onError: 'Failed to trigger cron job execution'
    }
  })(async ({ params, locals, send }) => {
    const job = locals.environment.cronService
      .getJobsStatus()
      .find(status => status.jobId === params.jobId)

    if (!job) {
      throw new NotFoundError(`Cron job with ID ${params.jobId} not found`)
    }

    if (!job.enabled) {
      throw new ValidationError(`Cron job with ID ${params.jobId} is disabled`)
    }

    await locals.environment.cronService.runJobNow(params.jobId)

    send({
      message: `Cron job ${params.jobId} executed successfully`,
      jobId: job.jobId,
      name: job.name,
      triggeredAt: new Date().toISOString()
    })
  })
)

export { router as cronJobsRouter }
