import { Router } from 'express'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { FeatureFlagDomain } from '@/library-common-resources/validators/domains/FeatureFlag'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'

const router = Router()

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

router.get(
  '/',
  withValidators({
    method: 'get',
    path: '/feature-flags',
    summary: 'Get available feature flags',
    response: {
      description: 'List of feature flags values',
      schema: FeatureFlagDomain.validators.FeatureFlagRecordSchema
    },
    loggerMessages: {
      onSuccess: 'Obtained feature flags list',
      onError: 'Failed to retrieve feature flags list'
    }
  })(async ({ send, locals }) => {
    const { launchDarklyClient } = locals.environment

    const allFlags = await launchDarklyClient.allFlags()

    send(allFlags)
  })
)

export { router as featureFlagsRouter }
