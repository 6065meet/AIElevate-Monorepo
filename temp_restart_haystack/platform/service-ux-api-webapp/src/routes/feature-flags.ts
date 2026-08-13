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
      schema: FeatureFlagDomain.validators.FeatureFlagsGetResponseSchema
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

router.get(
  '/:featureFlagKey',
  withValidators({
    method: 'get',
    path: '/feature-flags/:featureFlagKey',
    summary: 'Get a specific feature flag',
    params: {
      description: 'Feature flag key',
      schema: FeatureFlagDomain.validators.FeatureFlagGetRequestSchema
    },
    response: {
      description: 'Feature flag value',
      schema: FeatureFlagDomain.validators.FeatureFlagGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Retrieved feature flag value',
      onError: 'Failed to retrieve feature flag value'
    }
  })(async ({ send, params, locals }) => {
    const { launchDarklyClient } = locals.environment

    const flagValue = await launchDarklyClient.variation(
      params.featureFlagKey,
      false as boolean
    )

    send({
      featureFlagKey: params.featureFlagKey,
      value: flagValue ?? null
    })
  })
)

export { router as featureFlagsRouter }
