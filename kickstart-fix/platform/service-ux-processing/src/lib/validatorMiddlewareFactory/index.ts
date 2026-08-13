import {
  OpenAPIRegistry,
  OpenApiGeneratorV3
} from '@asteasolutions/zod-to-openapi'
import { commonMetrics } from '@/library-common-metrics/index'
import type { ValidatorMiddlewareFactoryTypes as VMFT } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory/types'
import { appConfig } from '@/src/config'

/**
 * Enable or disable OpenAPI/Swagger.
 * For the moment disabled due to issues with @asteasolutions/zod-to-openapi
 * that trigger an error like `TypeError: schema.openapi is not a function`.
 * An alternative that looks better: https://github.com/samchungy/zod-openapi
 */
export function isOpenApiSwaggerEnabled() {
  return false
}

/**
 * Enable OpenAPI/Swagger only in non-production.
 */
export function isSwaggerEnabled() {
  return appConfig.nodeEnv !== 'prod'
}

export const openAPIRegistry = new OpenAPIRegistry()

/**
 * Context object to be passed to the ValidatorMiddlewareFactory
 */
export function getValidatorMiddlewareFactoryParams(): VMFT.ValidatorMiddlewareFactoryOptions {
  const context: VMFT.ValidatorMiddlewareFactoryContext = {
    openAPIRegistry: isOpenApiSwaggerEnabled() ? openAPIRegistry : undefined,
    getLogger: res => res.locals.environment.logger
  }

  return {
    context,
    handlers: {
      onValidateParams: [
        commonMetrics.trackApiParamValidation.bind(commonMetrics)
      ],
      onValidateBody: [
        commonMetrics.trackApiBodyValidation.bind(commonMetrics)
      ],
      onValidateResponse: [
        commonMetrics.trackApiResponseValidation.bind(commonMetrics)
      ]
    }
  }
}

/**
 * Generate OpenAPI specification from the registry
 */
export function generateOpenAPISpec() {
  return new OpenApiGeneratorV3(openAPIRegistry.definitions).generateDocument({
    openapi: '3.0.0',
    info: {
      version: '1.0.0',
      title: 'service-ux-processing Service',
      description: 'Auto-generated API Documentation from Zod validators'
    },
    servers: [
      {
        url: appConfig.appBaseUrl,
        description: 'Development server'
      }
    ]
  })
}
