import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { FeedbackDomain } from '@/library-common-resources/validators/domains/Feedback'
import { LimiterConfig } from '@/src/config'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireAuth } from '../middlewares/requireAuth'

const router = Router()

const limiter = rateLimit({
  windowMs: LimiterConfig.windowMs,
  max: LimiterConfig.max
})

router.use(requireAuth)
router.use(limiter)

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

/**
 * @swagger
 * /feedback:
 *   post:
 *     summary: Submit general-purpose user feedback
 *     description: |
 *       Logs a single feedback event for any record (claim, encounter, service line)
 *       or general page. Feature-specific metadata is required via a discriminated
 *       union keyed by `feature`. Browser/header context is captured server-side.
 *       Currently log-only (no Elasticsearch index is written).
 *     tags:
 *       - Feedback
 *     responses:
 *       200:
 *         description: |
 *           Feedback logged; returns a status enum (currently always `success`).
 */
router.post(
  '/',
  withValidators({
    method: 'post',
    path: '/feedback',
    summary: 'Submit general-purpose user feedback',
    body: {
      schema: FeedbackDomain.validators.FeedbackCreateRequestSchema,
      description: 'Feedback payload with feature-discriminated metadata'
    },
    response: {
      description:
        'Acknowledgement payload containing a `status` enum (currently always `success`).',
      schema: FeedbackDomain.validators.FeedbackCreateResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully logged feedback',
      onError: 'Failed to log feedback'
    }
  })(async ({ req, body, locals, userContext, send }) => {
    const result = await locals.environment.feedbackController.submitFeedback(
      body,
      req,
      userContext
    )

    send(result)
  })
)

export { router as feedbackRouter }
