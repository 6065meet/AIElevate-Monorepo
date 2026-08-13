import { type NextFunction, type Request, type Response, Router } from 'express'
import { z } from 'zod'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireAuth } from '@/src/middlewares/requireAuth'
import { requireSamlFeatureFlag } from '@/src/middlewares/requireFeatureFlag'
import {
  CreateIdentityProviderPayloadSchema,
  ImportMetadataFilePayloadSchema,
  ImportMetadataResultSchema,
  ImportMetadataUrlPayloadSchema,
  SamlConfigurationSchema,
  SamlIdentityProviderSchema,
  SamlTestConfigSchema,
  SamlTestIdSchema,
  SamlTestStartResponseSchema,
  SamlTestStatusResponseSchema,
  UpdateIdentityProviderPayloadSchema,
  UpdateSpConfigurationPayloadSchema
} from '@/src/types/saml'

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

export const router = Router()

// ─── Logging middleware ──────────────────────────────────────────

router.use((req: Request, _res: Response, next: NextFunction) => {
  _res.locals.environment.logger.info({
    message: `SAML request: [${new Date().toISOString()}] ${req.method} ${req.path}`
  })

  next()
})

// ─── Feature flag gate ──────────────────────────────────────────

router.use(requireSamlFeatureFlag())

// ─── Public Auth Flow ────────────────────────────────────────────

/**
 * GET /saml/login
 * SP-initiated SSO entry point. Redirects to the IdP's SSO URL.
 */
router.get('/login', (req: Request, res: Response) => {
  res.locals.environment.samlController.initiateLogin(req, res)
})

/**
 * POST /saml/acs
 * Assertion Consumer Service. Receives SAML assertions from IdPs.
 */
router.post('/acs', (req: Request, res: Response) => {
  res.locals.environment.samlController.handleAcs(req, res)
})

/**
 * GET /saml/metadata
 * Serves the SP metadata XML for IdP auto-configuration.
 */
router.get('/metadata', (req: Request, res: Response) => {
  res.locals.environment.samlController.serveMetadata(req, res)
})

// ─── Admin: SP Configuration ─────────────────────────────────────

/**
 * GET /saml/configuration
 * Returns the full SAML configuration (SP settings + all IdPs).
 */
router.get(
  '/configuration',
  requireAuth,
  withValidators({
    method: 'get',
    path: '/saml/configuration',
    summary: 'Get full SAML configuration',
    response: {
      description: 'Full SAML configuration',
      schema: SamlConfigurationSchema
    },
    loggerMessages: {
      onSuccess: 'Retrieved SAML configuration',
      onError: 'Failed to retrieve SAML configuration'
    }
  })(async ({ send, locals, userContext }) => {
    const result =
      await locals.environment.samlConfigurationController.getConfiguration(
        userContext.requestId,
        userContext.userId
      )

    send(result)
  })
)

/**
 * PUT /saml/configuration
 * Updates SAML-specific SP settings (sign outgoing requests, entity ID).
 */
router.put(
  '/configuration',
  requireAuth,
  withValidators({
    method: 'put',
    path: '/saml/configuration',
    summary: 'Update SAML SP settings',
    body: {
      description: 'SP settings to update',
      schema: UpdateSpConfigurationPayloadSchema
    },
    response: {
      description: 'Success message',
      schema: z.object({ message: z.string() })
    },
    loggerMessages: {
      onSuccess: 'Updated SAML SP configuration',
      onError: 'Failed to update SAML SP configuration'
    }
  })(async ({ body, send, locals, userContext }) => {
    const result =
      await locals.environment.samlConfigurationController.updateSpConfiguration(
        body,
        userContext.requestId,
        userContext.userId
      )

    send(result)
  })
)

/**
 * POST /saml/configuration/metadata
 * Regenerates and downloads the SP metadata XML.
 */
router.post(
  '/configuration/metadata',
  requireAuth,
  withValidators({
    method: 'post',
    path: '/saml/configuration/metadata',
    summary: 'Regenerate SP metadata XML',
    response: {
      description: 'SP metadata XML content',
      schema: z.string()
    },
    loggerMessages: {
      onSuccess: 'Regenerated SP metadata XML',
      onError: 'Failed to regenerate SP metadata XML'
    }
  })(async ({ send, locals }) => {
    const result =
      await locals.environment.samlConfigurationController.regenerateSpMetadata()

    send(result)
  })
)

// ─── Admin: Identity Providers CRUD ──────────────────────────────

/**
 * GET /saml/identity-providers
 * Lists all identity providers.
 */
router.get(
  '/identity-providers',
  requireAuth,
  withValidators({
    method: 'get',
    path: '/saml/identity-providers',
    summary: 'List identity providers',
    response: {
      description: 'List of identity providers',
      schema: z.array(SamlIdentityProviderSchema)
    },
    loggerMessages: {
      onSuccess: 'Listed SAML identity providers',
      onError: 'Failed to list SAML identity providers'
    }
  })(async ({ send, locals, userContext }) => {
    const result =
      await locals.environment.samlConfigurationController.listIdentityProviders(
        userContext.requestId,
        userContext.userId
      )

    send(result)
  })
)

/**
 * POST /saml/identity-providers
 * Creates a new identity provider.
 */
router.post(
  '/identity-providers',
  requireAuth,
  withValidators({
    method: 'post',
    path: '/saml/identity-providers',
    summary: 'Create identity provider',
    body: {
      description: 'Identity provider data',
      schema: CreateIdentityProviderPayloadSchema
    },
    response: {
      description: 'Created identity provider',
      schema: SamlIdentityProviderSchema
    },
    loggerMessages: {
      onSuccess: 'Created SAML identity provider',
      onError: 'Failed to create SAML identity provider'
    }
  })(async ({ body, send, locals, userContext }) => {
    const result =
      await locals.environment.samlConfigurationController.createIdentityProvider(
        body,
        userContext.requestId,
        userContext.userId
      )

    send(result)
  })
)

/**
 * GET /saml/identity-providers/:id
 * Gets a single identity provider.
 */
router.get(
  '/identity-providers/:id',
  requireAuth,
  withValidators({
    method: 'get',
    path: '/saml/identity-providers/:id',
    summary: 'Get identity provider',
    response: {
      description: 'Identity provider',
      schema: SamlIdentityProviderSchema
    },
    loggerMessages: {
      onSuccess: 'Retrieved SAML identity provider',
      onError: 'Failed to retrieve SAML identity provider'
    }
  })(async ({ send, locals, userContext, req }) => {
    const result =
      await locals.environment.samlConfigurationController.getIdentityProvider(
        req.params.id,
        userContext.requestId,
        userContext.userId
      )

    send(result)
  })
)

/**
 * PUT /saml/identity-providers/:id
 * Updates an identity provider.
 */
router.put(
  '/identity-providers/:id',
  requireAuth,
  withValidators({
    method: 'put',
    path: '/saml/identity-providers/:id',
    summary: 'Update identity provider',
    body: {
      description: 'Fields to update',
      schema: UpdateIdentityProviderPayloadSchema
    },
    response: {
      description: 'Updated identity provider',
      schema: SamlIdentityProviderSchema
    },
    loggerMessages: {
      onSuccess: 'Updated SAML identity provider',
      onError: 'Failed to update SAML identity provider'
    }
  })(async ({ body, send, locals, userContext, req }) => {
    const result =
      await locals.environment.samlConfigurationController.updateIdentityProvider(
        req.params.id,
        body,
        userContext.requestId,
        userContext.userId
      )

    send(result)
  })
)

/**
 * DELETE /saml/identity-providers/:id
 * Deletes an identity provider.
 */
router.delete(
  '/identity-providers/:id',
  requireAuth,
  withValidators({
    method: 'delete',
    path: '/saml/identity-providers/:id',
    summary: 'Delete identity provider',
    response: {
      description: 'Success message',
      schema: z.object({ message: z.string() })
    },
    loggerMessages: {
      onSuccess: 'Deleted SAML identity provider',
      onError: 'Failed to delete SAML identity provider'
    }
  })(async ({ send, locals, userContext, req }) => {
    const result =
      await locals.environment.samlConfigurationController.deleteIdentityProvider(
        req.params.id,
        userContext.requestId,
        userContext.userId
      )

    send(result)
  })
)

// ─── Admin: Metadata Import ──────────────────────────────────────

/**
 * POST /saml/identity-providers/import-metadata-url
 * Imports an IdP from a metadata URL (parse only, does not save).
 */
router.post(
  '/identity-providers/import-metadata-url',
  requireAuth,
  withValidators({
    method: 'post',
    path: '/saml/identity-providers/import-metadata-url',
    summary: 'Import IdP metadata from URL',
    body: {
      description: 'Metadata URL',
      schema: ImportMetadataUrlPayloadSchema
    },
    response: {
      description: 'Parsed metadata fields',
      schema: ImportMetadataResultSchema
    },
    loggerMessages: {
      onSuccess: 'Imported SAML metadata from URL',
      onError: 'Failed to import SAML metadata from URL'
    }
  })(async ({ body, send, locals }) => {
    const result =
      await locals.environment.samlConfigurationController.importMetadataFromUrl(
        body
      )

    send(result)
  })
)

/**
 * POST /saml/identity-providers/import-metadata-file
 * Imports an IdP from raw metadata XML (parse only, does not save).
 */
router.post(
  '/identity-providers/import-metadata-file',
  requireAuth,
  withValidators({
    method: 'post',
    path: '/saml/identity-providers/import-metadata-file',
    summary: 'Import IdP metadata from XML file',
    body: {
      description: 'Raw metadata XML',
      schema: ImportMetadataFilePayloadSchema
    },
    response: {
      description: 'Parsed metadata fields',
      schema: ImportMetadataResultSchema
    },
    loggerMessages: {
      onSuccess: 'Imported SAML metadata from file',
      onError: 'Failed to import SAML metadata from file'
    }
  })(async ({ body, send, locals }) => {
    const result =
      await locals.environment.samlConfigurationController.importMetadataFromFile(
        body
      )

    send(result)
  })
)

// ─── Connection Test Flow ────────────────────────────────────────

/**
 * POST /saml/test/start
 * Accepts an unsaved IdP config, stores it in the session, and returns the
 * AuthnRequest redirect URL. The caller opens a popup to this URL.
 */
router.post(
  '/test/start',
  requireAuth,
  withValidators({
    method: 'post',
    path: '/saml/test/start',
    summary: 'Start a SAML connection test',
    body: {
      description: 'Unsaved IdP configuration to test',
      schema: SamlTestConfigSchema
    },
    response: {
      description: 'Redirect URL for the AuthnRequest',
      schema: SamlTestStartResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Started SAML connection test',
      onError: 'Failed to start SAML connection test'
    }
  })(async ({ body, send, req, locals }) => {
    const result = await locals.environment.samlController.startTestAuth(
      body,
      req
    )

    send(result)
  })
)

/**
 * POST /saml/test/acs
 * Receives the SAML assertion callback during a connection test.
 * Validates the assertion against the pending config stored in session.
 */
router.post('/test/acs', (req: Request, res: Response, next: NextFunction) => {
  void res.locals.environment.samlController.handleTestAcs(req, res).catch(next)
})

/**
 * GET /saml/test/status
 * Polls the current status of the SAML connection test from the session.
 */
router.get(
  '/test/status',
  requireAuth,
  withValidators({
    method: 'get',
    path: '/saml/test/status',
    summary: 'Poll SAML connection test status',
    query: {
      schema: SamlTestIdSchema
    },
    response: {
      description: 'Current test status',
      schema: SamlTestStatusResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Retrieved SAML test status',
      onError: 'Failed to retrieve SAML test status'
    }
  })(async ({ query, send, locals, req }) => {
    send(locals.environment.samlController.getTestStatus(req, query.testId))
  })
)

/**
 * POST /saml/test/clear
 * Clears the SAML test result from the session after the poller has consumed it.
 */
router.post(
  '/test/clear',
  requireAuth,
  withValidators({
    method: 'post',
    path: '/saml/test/clear',
    summary: 'Clear the SAML test result from session',
    body: {
      schema: SamlTestIdSchema
    },
    response: {
      schema: z.object({ success: z.literal(true) })
    },
    loggerMessages: {
      onSuccess: 'Cleared SAML test result',
      onError: 'Failed to clear SAML test result'
    }
  })(async ({ body, send, locals, req }) => {
    locals.environment.samlController.clearTestResult(req, body.testId)
    send({ success: true as const })
  })
)

export { router as samlRouter }
