import { Router } from 'express'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { UserDomain } from '@/library-common-resources/validators/domains/User'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireFeatureFlag } from '@/src/middlewares/requireFeatureFlag'
import { requireNodeEnvs } from '@/src/middlewares/requireNodeEnvs'

const router = Router()

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

// Ensure internal endpoints are protected by the feature flag
router.use(
  requireFeatureFlag('permanent-ux-ai-12497-enable-internal-endpoints')
)

router.use(requireNodeEnvs(['local', 'dev', 'test']))

/**
 * Create an internal user, only used for automation testing.
 */
/**
 * @swagger
 * /internal/users:
 *   post:
 *     summary: Create an internal user
 *     tags:
 *       - Internal
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - user
 *             properties:
 *               user:
 *                 type: object
 *                 required:
 *                   - email
 *                 properties:
 *                   email:
 *                     type: string
 *                   name:
 *                     type: string
 *                     description: Optional display name. Defaults to email prefix.
 *                   active:
 *                     type: boolean
 *                     description: Optional active flag. Defaults to true.
 *                   roles:
 *                     type: array
 *                     description: Optional user roles. role_internal is always enforced.
 *                     items:
 *                       type: string
 *                       enum:
 *                         - role_no_access
 *                         - role_viewer
 *                         - role_contributor
 *                         - role_admin
 *                         - role_internal
 *                   groups:
 *                     type: array
 *                     description: Optional group identifiers. Defaults to empty array.
 *                     items:
 *                       type: string
 *     responses:
 *       200:
 *         description: Internal user created successfully. Defaults applied when omitted (name from email prefix, active=true, groups=[]), and role_internal is always enforced.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required:
 *                 - success
 *                 - message
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 createdAt:
 *                   type: string
 */
router.post(
  '/',
  withValidators({
    method: 'post',
    path: '/internal/users',
    summary: 'Create internal user',
    body: {
      schema: UserDomain.validators.InternalUserCreateRequestSchema
    },
    response: {
      description: 'Return created user details',
      schema: UserDomain.validators.UserSuccessResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully created user',
      onError: 'Failed to create user'
    }
  })(async ({ body, locals, userContext, send }) => {
    const results = await locals.environment.internalUserController.createUser(
      body,
      userContext
    )

    send(results)
  })
)

/**
 * Update an internal user by email.
 */
/**
 * @swagger
 * /internal/users/{email}:
 *   put:
 *     summary: Update an internal user by email
 *     tags:
 *       - Internal
 *     parameters:
 *       - in: path
 *         name: email
 *         required: true
 *         schema:
 *           type: string
 *         description: Email address of the internal user to update
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - user
 *             properties:
 *               user:
 *                 type: object
 *                 properties:
 *                   name:
 *                     type: string
 *                     description: Optional display name. Defaults to email prefix.
 *                   active:
 *                     type: boolean
 *                     description: Optional active flag. Defaults to true.
 *                   roles:
 *                     type: array
 *                     description: Optional user roles. role_internal is always enforced.
 *                     items:
 *                       type: string
 *                       enum:
 *                         - role_no_access
 *                         - role_viewer
 *                         - role_contributor
 *                         - role_admin
 *                         - role_internal
 *                   groups:
 *                     type: array
 *                     description: Optional group identifiers. Defaults to empty array.
 *                     items:
 *                       type: string
 *     responses:
 *       200:
 *         description: Internal user updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required:
 *                 - success
 *                 - message
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 */
router.put(
  '/:email',
  withValidators({
    method: 'put',
    path: '/internal/users/:email',
    summary: 'Update internal user by email',
    params: {
      schema: UserDomain.validators.UserParamsRequestSchema
    },
    body: {
      schema: UserDomain.validators.InternalUserUpdateRequestSchema
    },
    response: {
      description: 'Return update result',
      schema: UserDomain.validators.UserSuccessResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully updated internal user',
      onError: 'Failed to update internal user'
    }
  })(
    async ({ params, body, locals, userContext, send, sendForbiddenError }) => {
      const updatedUser =
        await locals.environment.internalUserController.updateUserByEmail(
          params.email,
          body,
          userContext.requestId,
          userContext.userId
        )

      if (!updatedUser) {
        return sendForbiddenError({ error: 'access_denied' })
      }

      send(updatedUser)
    }
  )
)

/**
 * Delete an internal user by email.
 */
/**
 * @swagger
 * /internal/users:
 *   delete:
 *     summary: Delete an internal user by email
 *     tags:
 *       - Internal
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *     responses:
 *       200:
 *         description: Internal user deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required:
 *                 - success
 *                 - message
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 */
router.delete(
  '/',
  withValidators({
    method: 'delete',
    path: '/internal/users',
    summary: 'Delete internal user by email',
    body: {
      schema: UserDomain.validators.InternalUserDeleteRequestSchema
    },
    response: {
      description: 'Return deletion result',
      schema: UserDomain.validators.UserSuccessResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully deleted internal user',
      onError: 'Failed to delete internal user'
    }
  })(async ({ body, locals, userContext, send, sendForbiddenError }) => {
    const { email } = body

    const deletedUser =
      await locals.environment.internalUserController.deleteUserByEmail(
        email,
        userContext.requestId,
        userContext.userId
      )

    if (!deletedUser) {
      return sendForbiddenError({ error: 'access_denied' })
    }

    send(deletedUser)
  })
)

export { router as internalUserRouter }
