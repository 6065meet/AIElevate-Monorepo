import { Router } from 'express'
import { z } from 'zod'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { ProductSetupDomain } from '@/library-common-resources/validators/domains/ProductSetup'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireOnboardingv2FeatureFlag } from '@/src/middlewares/requireFeatureFlag'
import {
  getOnboardingSessionEmail,
  requireOnboardingAuth
} from '../middlewares/requireAuth'

const router = Router()

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

/**
 * @swagger
 * /product-setup/config:
 *   get:
 *     summary: Get product setup configuration
 *     description: Returns the configuration of the product setup service.
 *     tags:
 *       - Product Setup
 *     responses:
 *       200:
 *         description: Returns the configuration of the product setup service
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 source:
 *                   type: string
 *                 admin_email:
 *                   type: string
 *                 config:
 *                   type: object
 *                   properties:
 *                     host:
 *                       type: string
 *                     basic_user:
 *                       type: string
 *                     ca_certs:
 *                       type: string
 *                     verify_certs:
 *                       type: boolean
 *                     request_timeout:
 *                       type: integer
 */
router.get(
  '/config',
  requireOnboardingv2FeatureFlag(),
  withValidators({
    method: 'get',
    path: '/product-setup/config',
    summary: 'Get Product Setup configuration',
    response: {
      description:
        'Returns the product setup configuration or null when not authenticated',
      schema:
        ProductSetupDomain.validators.ProductSetupConfigResponseSchema.nullable()
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved product setup configuration',
      onError: 'Error retrieving product setup configuration'
    }
  })(async ({ req, userContext, send, locals }) => {
    const email = getOnboardingSessionEmail(req)

    if (!email) {
      send(null)
      return
    }

    const results = await locals.environment.productSetupController.config(
      userContext.requestId
    )
    send(results)
  })
)

/**
 * @swagger
 * /product-setup/config/apply:
 *   post:
 *     summary: Apply product setup configuration
 *     description: Applies the provided configuration to the product setup service.
 *     tags:
 *       - Product Setup
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               host:
 *                 type: string
 *               username:
 *                 type: string
 *               password:
 *                 type: string
 *               certificate:
 *                 type: string
 *                 example: "-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----"
 *     responses:
 *       200:
 *         description: Returns the result of the configuration application
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 */
router.post(
  '/config/apply',
  requireOnboardingv2FeatureFlag(),
  withValidators({
    method: 'post',
    path: '/product-setup/config/apply',
    summary: 'Apply product setup configuration (onboarding)',
    body: {
      description:
        'Request payload for applying the product setup configuration. Omit or send an empty body for SaaS‑managed platforms — credentials are read from AKV.',
      schema: ProductSetupDomain.validators.ProductSetupRequestSchema.nullish()
    },
    response: {
      description: 'Returns the result of the configuration application',
      schema: ProductSetupDomain.validators.ProductSetupResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully applied product setup configuration',
      onError: 'Error applying product setup configuration'
    }
  })(async ({ userContext, body, send, locals }) => {
    const results =
      await locals.environment.productSetupController.applyConfiguration(
        body,
        userContext.requestId
      )
    send(results)
  })
)

/**
 * @swagger
 * /product-setup/config/test:
 *   post:
 *     summary: Test product setup connection
 *     description: Tests the connection to the product setup service using the provided configuration.
 *     tags:
 *       - Product Setup
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               host:
 *                 type: string
 *               username:
 *                 type: string
 *               password:
 *                 type: string
 *               certificate:
 *                 type: string
 *                 example: "-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----"
 *     responses:
 *       200:
 *         description: Returns the result of the connection test
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 */
router.post(
  '/config/test',
  requireOnboardingv2FeatureFlag(),
  withValidators({
    method: 'post',
    path: '/product-setup/config/test',
    summary: 'Test product setup connection (onboarding)',
    body: {
      description: 'Request payload for testing the product setup connection',
      schema: ProductSetupDomain.validators.ProductSetupRequestSchema
    },
    response: {
      description: 'Returns the result of the connection test',
      schema: ProductSetupDomain.validators.ProductSetupResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully tested product setup connection',
      onError: 'Error testing product setup connection'
    }
  })(async ({ userContext, body, send, locals }) => {
    const results =
      await locals.environment.productSetupController.testRecoveryElasticSearchConnection(
        body,
        userContext.requestId
      )
    send(results)
  })
)

/**
 * @swagger
 * /product-setup/status:
 *   get:
 *     summary: Get product setup status
 *     description: Returns the status of the product setup service.
 *     tags:
 *       - Product Setup
 *     responses:
 *       200:
 *         description: Returns the status of the product setup service.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 elastic_connected:
 *                   type: boolean
 *                 has_config:
 *                   type: boolean
 *                 hosts:
 *                   type: array
 *                   items:
 *                     type: string
 *                 bootstrap_status:
 *                   type: string
 *                 bootstrap_error:
 *                   type: string
 *                   nullable: true
 *                 elastic_reconnect_error:
 *                   type: string
 *                   nullable: true
 *                 egress_ip:
 *                   type: string
 *                   nullable: true
 */
router.get(
  '/status',
  requireOnboardingv2FeatureFlag(),
  withValidators({
    method: 'get',
    path: '/product-setup/status',
    summary: 'Get product setup status',
    response: {
      description: 'Returns the status of the product setup service',
      schema: ProductSetupDomain.validators.ProductSetupStatusResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved product setup status',
      onError: 'Error retrieving product setup status'
    }
  })(async ({ userContext, send, locals }) => {
    const results = await locals.environment.productSetupController.status(
      userContext.requestId
    )
    send(results)
  })
)

/**
 * @swagger
 * /product-setup/needs-onboarding:
 *   get:
 *     summary: Check if platform needs onboarding
 *     description: Returns whether the platform requires onboarding before the main application can be shown. Safe for public client — no sensitive configuration is exposed.
 *     tags:
 *       - Product Setup
 *     responses:
 *       200:
 *         description: Onboarding requirement status
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 needsOnboarding:
 *                   type: boolean
 */
router.get(
  '/needs-onboarding',
  requireOnboardingv2FeatureFlag(),
  withValidators({
    method: 'get',
    path: '/product-setup/needs-onboarding',
    summary: 'Check if platform needs onboarding',
    response: {
      description: 'Returns whether the platform needs onboarding',
      schema:
        ProductSetupDomain.validators.ProductSetupNeedsOnboardingResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully checked onboarding requirement',
      onError: 'Error checking onboarding requirement'
    }
  })(async ({ req, userContext, send, locals }) => {
    const forceSaas = req.query.ailevate === '1'

    const results =
      await locals.environment.productSetupController.needsOnboarding(
        userContext.requestId,
        forceSaas
      )
    send(results)
  })
)

/**
 * @swagger
 * /product-setup/profile:
 *   get:
 *     summary: Get onboarding session profile
 *     description: Returns onboarding session user profile or null when not authenticated.
 *     tags:
 *       - Product Setup
 *     responses:
 *       200:
 *         description: Onboarding profile payload or null
 */
router.get(
  '/profile',
  requireOnboardingv2FeatureFlag(),
  withValidators({
    method: 'get',
    path: '/product-setup/profile',
    summary: 'Get onboarding session profile',
    response: {
      description: 'Returns onboarding session profile or null',
      schema: ProductSetupDomain.validators.ProductSetupProfileResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved onboarding session profile',
      onError: 'Error retrieving onboarding session profile'
    }
  })(async ({ req, send }) => {
    const email = getOnboardingSessionEmail(req)

    send(email ? { user: { email } } : null)
  })
)

/**
 * @swagger
 * /product-setup/logout:
 *   get:
 *     summary: Logout onboarding user
 *     description: Clears onboarding session and cookie.
 *     tags:
 *       - Product Setup
 *     responses:
 *       204:
 *         description: Onboarding logout completed successfully.
 */
router.get(
  '/logout',
  requireOnboardingv2FeatureFlag(),
  withValidators({
    method: 'get',
    path: '/product-setup/logout',
    summary: 'Logout onboarding user',
    response: {
      schema: z.never()
    },
    loggerMessages: {
      onSuccess: 'Successfully logged out onboarding user',
      onError: 'Error logging out onboarding user'
    }
  })(async ({ req, userContext, sendStatus, locals }) => {
    await locals.environment.productSetupController.logoutOnboardingSession(
      req,
      userContext.requestId
    )

    sendStatus(204)
  })
)

/**
 * @swagger
 * /product-setup/admin-email:
 *   get:
 *     summary: Get AKV-configured admin email
 *     description: Returns the admin email stored in AKV without leaking Elasticsearch infrastructure details. Safe for pre-authentication flows.
 *     tags:
 *       - Product Setup
 *     responses:
 *       200:
 *         description: AKV admin email
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 admin_email:
 *                   type: string
 *                   nullable: true
 */
router.get(
  '/admin-email',
  requireOnboardingv2FeatureFlag(),
  withValidators({
    method: 'get',
    path: '/product-setup/admin-email',
    summary: 'Get AKV-configured admin email',
    response: {
      description: 'Returns the AKV admin email',
      schema: ProductSetupDomain.validators.ProductSetupAdminEmailResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved AKV admin email',
      onError: 'Error retrieving AKV admin email'
    }
  })(async ({ userContext, send, locals }) => {
    const results =
      await locals.environment.productSetupController.getAdminEmail(
        userContext.requestId
      )
    send(results)
  })
)

/**
 * @swagger
 * /product-setup/admin-email:
 *   post:
 *     summary: Persist setup admin email
 *     description: Stores the onboarding admin email in AKV for subsequent setup flows.
 *     tags:
 *       - Product Setup
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               admin_email:
 *                 type: string
 *                 format: email
 *             required:
 *               - admin_email
 *     responses:
 *       200:
 *         description: Returns the result of admin email persistence
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 */
router.post(
  '/admin-email',
  requireOnboardingv2FeatureFlag(),
  withValidators({
    method: 'post',
    path: '/product-setup/admin-email',
    summary: 'Persist onboarding admin email',
    body: {
      description: 'Request payload for persisting onboarding admin email',
      schema: ProductSetupDomain.validators.ProductSetupAdminEmailRequestSchema
    },
    response: {
      description: 'Returns result of admin email persistence',
      schema: ProductSetupDomain.validators.ProductSetupResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully stored onboarding admin email',
      onError: 'Error storing onboarding admin email'
    }
  })(async ({ userContext, body, send, locals }) => {
    const result =
      await locals.environment.productSetupController.saveSetupAdminEmail(
        body,
        userContext.requestId
      )

    send(result)
  })
)

/**
 * @swagger
 * /product-setup/admin-user:
 *   post:
 *     summary: Persist setup admin user in DB
 *     description: Creates onboarding admin user in DB from AKV email when missing.
 *     tags:
 *       - Product Setup
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               admin_email:
 *                 type: string
 *                 format: email
 *             required:
 *               - admin_email
 *     responses:
 *       200:
 *         description: Returns the result of admin user persistence
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 */
router.post(
  '/admin-user',
  requireOnboardingv2FeatureFlag(),
  requireOnboardingAuth,
  withValidators({
    method: 'post',
    path: '/product-setup/admin-user',
    summary: 'Persist onboarding admin user in DB',
    body: {
      description: 'Request payload for persisting onboarding admin user in DB',
      schema: ProductSetupDomain.validators.ProductSetupAdminEmailRequestSchema
    },
    response: {
      description: 'Returns result of admin user persistence',
      schema: ProductSetupDomain.validators.ProductSetupResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully stored onboarding admin user in DB',
      onError: 'Error storing onboarding admin user in DB'
    }
  })(async ({ userContext, body, send, locals }) => {
    const result =
      await locals.environment.productSetupController.saveSetupAdminUser(
        body,
        userContext.requestId
      )

    send(result)
  })
)

/**
 * @swagger
 * /product-setup/request-magic-link:
 *   post:
 *     summary: Request setup admin magic link
 *     description: Sends a magic link to the AKV-configured setup admin email.
 *     tags:
 *       - Product Setup
 *     responses:
 *       200:
 *         description: Magic link request result
 */

router.post(
  '/request-magic-link',
  requireOnboardingv2FeatureFlag(),
  withValidators({
    method: 'post',
    path: '/product-setup/request-magic-link',
    summary: 'Request setup admin magic link',
    response: {
      description: 'Returns the result of setup magic link request',
      schema: LoginDomain.validators.MagicLinkEmailCreateResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully requested setup magic link',
      onError: 'Error requesting setup magic link'
    }
  })(async ({ userContext, send, locals }) => {
    const result =
      await locals.environment.productSetupController.requestSetupMagicLink(
        userContext.requestId || 'unknown'
      )

    send(result)
  })
)

/**
 * @swagger
 * /product-setup/verify-magic-link:
 *   get:
 *     summary: Validate setup magic link login
 *     description: Verifies onboarding magic link token/code and creates onboarding session.
 *     tags:
 *       - Product Setup
 *     parameters:
 *       - in: query
 *         name: token
 *         required: false
 *         schema:
 *           type: string
 *       - in: query
 *         name: code
 *         required: false
 *         schema:
 *           type: string
 *     responses:
 *       302:
 *         description: Redirects to onboarding page on success or error page on failure.
 */
router.get(
  '/verify-magic-link',
  requireOnboardingv2FeatureFlag(),
  withValidators({
    method: 'get',
    path: '/product-setup/verify-magic-link',
    summary: 'Validate setup magic link login',
    query: {
      schema: LoginDomain.validators.MagicLinkEmailVerifyQuerySchema
    },
    response: {
      schema: z.never()
    },
    loggerMessages: {
      onSuccess: 'Successfully verified setup magic link',
      onError: 'Error verifying setup magic link'
    }
  })(async ({ req, query, locals, userContext, redirect, sendStatus }) => {
    const requestId = userContext.requestId || 'setup-magic-link-login-return'

    const redirectUrl =
      await locals.environment.productSetupController.verifySetupMagicLink(
        req,
        query,
        requestId
      )

    // If the request is an XHR and there's an error, return 403 instead of redirecting
    if (query.xhr === '1' && redirectUrl.includes('?error=')) {
      sendStatus(403)
      return
    }

    redirect(redirectUrl)
  })
)

export { router as productSetupRouter }
