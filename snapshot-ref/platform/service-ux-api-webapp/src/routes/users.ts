import { Router } from 'express'
import { z } from 'zod'
import { ServiceUnavailableError } from '@/library-common-resources/errors/exceptions'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { UserDomain } from '@/library-common-resources/validators/domains/User'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireAuth } from '../middlewares/requireAuth'

const router = Router()

// requireAuth middleware applied per route since /profile needs to allow unauthenticated access

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

/**
 * @swagger
 * /users/profile:
 *   get:
 *     summary: Get current user profile
 *     description: Retrieves the profile information for the currently authenticated user. Requires authentication via session.
 *     tags:
 *       - Users
 *     security:
 *       - sessionAuth: []
 *     responses:
 *       200:
 *         description: User profile retrieved successfully or null if not authenticated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required:
 *                 - user
 *               properties:
 *                 user:
 *                   type: object
 *                   required:
 *                     - name
 *                     - email
 *                     - active
 *                     - roles
 *                     - groups
 *                     - createdAt
 *                     - authTypes
 *                   properties:
 *                     name:
 *                       type: string
 *                       description: Full name of the user
 *                       example: "John Doe"
 *                     email:
 *                       type: string
 *                       format: email
 *                       description: Email address of the user
 *                       example: "john.doe@example.com"
 *                     active:
 *                       type: boolean
 *                       description: Whether the user account is active
 *                       example: true
 *                     roles:
 *                       type: array
 *                       items:
 *                         type: string
 *                       description: List of roles assigned to the user
 *                       example: ["role_admin"]
 *                     groups:
 *                       type: array
 *                       items:
 *                         type: string
 *                       description: List of groups the user belongs to
 *                       example: ["Engineering", "Admin Team"]
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                       description: Timestamp when the user was created
 *                       example: "2024-06-04T09:57:19.370Z"
 *                     lastSignIn:
 *                       type: string
 *                       format: date-time
 *                       description: Timestamp of the user's last sign-in
 *                       example: "2024-06-04T14:30:15.123Z"
 *                     authTypes:
 *                       type: array
 *                       items:
 *                         type: string
 *                       description: List of authentication methods available to the user
 *                       example: ["MICROSOFT", "MAGICLINK"]
 */
router.get(
  '/profile',
  withValidators({
    method: 'get',
    path: '/users/profile',
    summary: 'Get user profile',
    response: {
      description: 'Return user profile',
      schema: UserDomain.validators.UserGetProfileResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved user profile',
      onError: 'Failed to get user profile'
    }
  })(async ({ req, locals, send }) => {
    let results = null

    const isOnPrem = await locals.environment.productSetupService.isOnPrem()

    if (isOnPrem) {
      // Check if DB is connected
      const dbCheck =
        await locals.environment.productSetupService.isDBConnected()

      // Throw 503 if DB is not connected and user is not an admin
      // Admin bypass allows admins to still login and fix issues
      if (!dbCheck && !req.user?.user?.roles?.includes('role_admin')) {
        throw new ServiceUnavailableError('DB is currently unavailable', {
          status: 'es_connection_lost'
        })
      }
    }

    if (req.user?.user?.email) {
      results = req.user as UserDomain.UserGetProfileResponse
    }

    send(results)
  })
)

/**
 * @swagger
 * /users/accounts:
 *   get:
 *     summary: Get all user accounts
 *     tags:
 *       - Users
 *     responses:
 *       200:
 *         description: List of user accounts retrieved
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required:
 *                 - accounts
 *               properties:
 *                 accounts:
 *                   type: array
 *                   items:
 *                     type: object
 *                     required:
 *                       - email
 *                       - roles
 *                       - active
 *                     properties:
 *                       email:
 *                         type: string
 *                         format: email
 *                       roles:
 *                         type: array
 *                         items:
 *                           type: string
 *                       active:
 *                         type: boolean
 *                       authTypes:
 *                         type: array
 *                         items:
 *                           type: string
 *                       lastSignIn:
 *                         type: string
 *                         format: date-time
 */
router.get(
  '/accounts',
  requireAuth,
  withValidators({
    method: 'get',
    path: '/users/accounts',
    summary: 'Get all user accounts',
    response: {
      description: 'Return user accounts',
      schema: UserDomain.validators.UserAccountsGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved user accounts',
      onError: 'Failed to get user accounts'
    }
  })(async ({ locals, userContext, send }) => {
    const results = await locals.environment.userController.getAllAccounts(
      userContext.requestId,
      userContext.userId
    )

    send(results)
  })
)

/**
 * Retrieve a list of users with pagination support (offset or cursor-based).
 * Not yet used, only here to demonstrate ListParams usage.
 * Will replace /accounts endpoints in the future.
 */
router.get(
  '/list',
  requireAuth,
  withValidators({
    method: 'get',
    path: '/users/list',
    summary: 'Get user list',
    query: {
      description: 'Pagination parameters',
      schema: z.union([
        UserDomain.validators.UserGetOffsetParamsSchema,
        UserDomain.validators.UserGetCursorParamsSchema
      ])
    },
    response: {
      description: 'User list retrieved successfully',
      schema: UserDomain.validators.UserGetListParamsResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully obtained users list',
      onError: 'Error getting users list'
    }
  })(async ({ send, query, locals, userContext }) => {
    const result = await locals.environment.userController.getUsers(
      query,
      userContext
    )

    send(result)
  })
)

/**
 * @swagger
 * /users/{email}:
 *   get:
 *     summary: Get user by email
 *     tags:
 *       - Users
 *     parameters:
 *       - in: path
 *         name: email
 *         required: true
 *         schema:
 *           type: string
 *         description: Email address of the user
 *     responses:
 *       200:
 *         description: User data retrieved
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 */
router.get(
  '/:email',
  requireAuth,
  withValidators({
    method: 'get',
    path: '/users/:email',
    summary: 'Get user by email',
    params: {
      schema: UserDomain.validators.UserParamsRequestSchema
    },
    response: {
      description: 'Return user details',
      schema: UserDomain.validators.UserGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved user details',
      onError: 'Failed to get user details'
    }
  })(async ({ params, locals, userContext, send }) => {
    const results = await locals.environment.userController.getUserByEmail(
      params.email,
      userContext.requestId,
      userContext.userId
    )

    send(results)
  })
)

/**
 * @swagger
 * /users/{email}:
 *   post:
 *     summary: Create or update a user
 *     tags:
 *       - Users
 *     parameters:
 *       - in: path
 *         name: email
 *         required: true
 *         schema:
 *           type: string
 *         description: Email address of the user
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
 *                   - active
 *                 properties:
 *                   name:
 *                     type: string
 *                     description: Full name of the user
 *                     example: "John Doe"
 *                   email:
 *                     type: string
 *                     format: email
 *                     description: Email address of the user
 *                     example: "john.doe@example.com"
 *                   active:
 *                     type: boolean
 *                     description: Whether the user account is active
 *                     example: true
 *                   roles:
 *                     type: array
 *                     maxItems: 1
 *                     items:
 *                       type: string
 *                       enum: [role_viewer, role_admin, role_contributor]
 *                     description: Single role assigned to the user (maximum one role allowed)
 *                     example: ["role_admin"]
 *                   groups:
 *                     type: array
 *                     items:
 *                       type: string
 *                     description: List of groups the user belongs to
 *                     example: ["Engineering", "Admin Team"]
 *     responses:
 *       200:
 *         description: User created or updated successfully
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
router.post(
  '/:email',
  requireAuth,
  withValidators({
    method: 'post',
    path: '/users/:email',
    summary: 'Get user by email',
    params: {
      schema: UserDomain.validators.UserParamsRequestSchema
    },
    body: {
      schema: UserDomain.validators.UserCreateRequestSchema
    },
    response: {
      description: 'Return user details',
      schema: UserDomain.validators.UserSuccessResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved user details',
      onError: 'Failed to get user details'
    }
  })(async ({ params, body, locals, userContext, send }) => {
    const results = await locals.environment.userController.createOrUpdateUser(
      params.email,
      body,
      userContext.requestId,
      userContext.userId
    )

    send(results)
  })
)

/**
 * @swagger
 * /users/{email}:
 *   delete:
 *     summary: Delete a user by email
 *     tags:
 *       - Users
 *     parameters:
 *       - in: path
 *         name: email
 *         required: true
 *         schema:
 *           type: string
 *         description: Email address of the user to delete
 *     responses:
 *       200:
 *         description: User deleted successfully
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
  '/:email',
  requireAuth,
  withValidators({
    method: 'delete',
    path: '/users/:email',
    summary: 'Delete user by email',
    params: {
      schema: UserDomain.validators.UserParamsRequestSchema
    },
    response: {
      description: 'Return user details',
      schema: UserDomain.validators.UserSuccessResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully deleted user',
      onError: 'Failed to delete user'
    }
  })(async ({ params, locals, userContext, send }) => {
    const results = await locals.environment.userController.deleteUserByEmail(
      params.email,
      userContext.requestId,
      userContext.userId
    )

    send(results)
  })
)

export { router as userRouter }
