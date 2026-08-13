import { type Request, type Response, Router } from 'express'
import type { z } from 'zod'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { UserDomain } from '@/library-common-resources/validators/domains/User'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireAuth } from '../middlewares/requireAuth'
import type { RequestWithAuth } from '../types/auth'
import type { UserManagementRequest } from '../types/users'

/**
 * @swagger
 * components:
 *   schemas:
 *     UserRoleItem:
 *       type: object
 *       required:
 *         - roleId
 *         - userCount
 *       properties:
 *         roleId:
 *           type: string
 *           example: role_admin
 *           description: The role identifier
 *         userCount:
 *           type: integer
 *           example: 5
 *           description: Number of users assigned to this role
 *
 *     UserRolesResponse:
 *       type: array
 *       items:
 *         $ref: '#/components/schemas/UserRoleItem'
 *
 *     UsersByRoleResponse:
 *       type: object
 *       required:
 *         - users
 *       properties:
 *         users:
 *           type: array
 *           items:
 *             type: string
 *           description: List of user IDs
 *         bookmark:
 *           type: string
 *           description: Cursor for next page (undefined if no more pages)
 */

const router = Router()

router.use(requireAuth)

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

/**
 * @swagger
 * /user_management:
 *   get:
 *     summary: Get user management data
 *     description: Retrieves user access or configuration metadata. URL/query parameters not yet implemented.
 *     tags: [UserManagement]
 *     responses:
 *       200:
 *         description: User management data retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *       400:
 *         description: Bad request
 *       500:
 *         description: Server error
 */
router.get('/', async (req: Request, res: Response) => {
  // TODO: wire up the url params when they are defined
  const params = req.params as UserManagementRequest
  const result =
    await res.locals.environment.userService.getUserManagement(params)
  res.send(result)
})

/**
 * @swagger
 * /user_management/roles:
 *   get:
 *     summary: Retrieve all roles with user counts
 *     description: >
 *       Returns every role along with how many users are assigned to each.
 *       Protected endpoint; requires a valid session or token.
 *     tags:
 *       - UserManagement
 *     parameters:
 *       - in: header
 *         name: x-request-id
 *         schema:
 *           type: string
 *         required: false
 *         description: Correlation ID for tracing the request
 *       - in: header
 *         name: x-user-id
 *         schema:
 *           type: string
 *         required: false
 *         description: Fallback user identifier if authentication middleware did not populate req.user
 *     responses:
 *       200:
 *         description: Roles retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UserRolesResponse'
 *       400:
 *         description: Bad Request — invalid headers or parameters
 *       401:
 *         description: Unauthorized — authentication required
 *       500:
 *         description: Server error — failed to fetch roles
 */
router.get(
  '/roles',
  withValidators({
    method: 'get',
    path: '/user_management/roles',
    summary: 'Retrieve all roles with user counts',
    response: {
      schema: UserDomain.validators.UserRolesGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved all roles',
      onError: 'Error retrieving roles'
    }
  })(async ({ headers, locals, send, userContext }) => {
    const response = await locals.environment.userManagementController.getRoles(
      userContext.requestId,
      userContext.userId
    )

    send(response)
  })
)

/**
 * @swagger
 * /user_management/roles/users:
 *   post:
 *     summary: Fetch paginated user IDs for a given role
 *     description: >
 *       Returns a page of user IDs matching the specified role.
 *       Supports cursor-based pagination via `bookmark`.
 *       Protected endpoint; requires a valid session or token.
 *     tags:
 *       - UserManagement
 *     parameters:
 *       - in: header
 *         name: x-request-id
 *         schema:
 *           type: string
 *         required: false
 *         description: Correlation ID for tracing the request
 *       - in: header
 *         name: x-user-id
 *         schema:
 *           type: string
 *         required: false
 *         description: Fallback user identifier if authentication middleware did not populate req.user
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum:
 *             - asc
 *             - desc
 *         description: |
 *           Sort order (default: asc)
 *       - in: query
 *         name: page_size
 *         schema:
 *           type: integer
 *         description: |
 *           Number of items per page (default: 10)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - roleId
 *             properties:
 *               roleId:
 *                 type: string
 *                 example: role_contributor
 *                 description: The role identifier to fetch users for
 *               bookmark:
 *                 type: string
 *                 description: 'Cursor from previous page for pagination'
 *     responses:
 *       200:
 *         description: User IDs page retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UsersByRoleResponse'
 *       400:
 *         description: Bad Request — validation failed for headers, query parameters, or request body
 *       401:
 *         description: Unauthorized — authentication required
 *       500:
 *         description: Server error — failed to fetch user IDs
 */
router.post(
  '/roles/users',
  withValidators({
    method: 'post',
    path: '/user_management/roles/users',
    summary: 'Fetch paginated user IDs for a given role',
    query: {
      schema: UserDomain.validators.UserRolesPostQuerySchema
    },
    body: {
      schema: UserDomain.validators.UserRolesPostRequestSchema
    },
    response: {
      schema: UserDomain.validators.UserRolesPostResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved user IDs by role',
      onError: 'Error retrieving user IDs by role'
    }
  })(async ({ headers, query, body, locals, send, userContext }) => {
    const response =
      await locals.environment.userManagementController.getUsersByRole(
        body.roleId,
        query.sort,
        query.page_size,
        body.bookmark,
        userContext.requestId,
        userContext.userId
      )

    send(response)
  })
)

/**
 * @swagger
 * /user_management/bulk/{action}:
 *   post:
 *     summary: Perform a bulk update or delete action on users
 *     description: |
 *       Executes a bulk operation on users:
 *       - `update`: Modifies user properties (requires `emails` and optional `properties`)
 *       - `delete`: Deletes users (requires only `emails`)
 *
 *       Note: `properties` is only relevant when `action` is `update`.
 *     tags:
 *       - UserManagement
 *     parameters:
 *       - in: path
 *         name: action
 *         required: true
 *         schema:
 *           type: string
 *           enum: [update, delete]
 *         description: The type of bulk action to perform
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             oneOf:
 *               - title: Bulk Update Payload
 *                 type: object
 *                 required:
 *                   - emails
 *                 properties:
 *                   emails:
 *                     type: array
 *                     description: List of user email addresses to update
 *                     items:
 *                       type: string
 *                   properties:
 *                     type: object
 *                     description: Key-value map of user fields to update
 *                     additionalProperties: true
 *                     example:
 *                       roles: ["role_admin"]
 *                       active: true
 *               - title: Bulk Delete Payload
 *                 type: object
 *                 required:
 *                   - emails
 *                 properties:
 *                   emails:
 *                     type: array
 *                     description: List of user email addresses to delete
 *                     items:
 *                       type: string
 *     responses:
 *       200:
 *         description: Bulk action result
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [success, deleted, failed, errors]
 *               properties:
 *                 success:
 *                   type: integer
 *                   example: 2
 *                 deleted:
 *                   type: integer
 *                   example: 1
 *                 failed:
 *                   type: integer
 *                   example: 1
 *                 errors:
 *                   type: array
 *                   items:
 *                     type: object
 *                     additionalProperties: true
 *       400:
 *         description: Invalid action or payload
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.post(
  '/bulk/:action',
  requireAuth,
  async (req: Request, res: Response) => {
    const logger = res.locals.environment.logger
    const requestId = (req.headers['x-request-id'] as string) || 'unknown'
    const userId = (req as RequestWithAuth).userId
    const rawAction = req.params.action
    const rawBody = req.body

    try {
      // Validate based on the specific action
      let validatedBody:
        | z.infer<typeof UserDomain.validators.UsersBulkUpdateRequestSchema>
        | z.infer<typeof UserDomain.validators.UsersBulkDeleteRequestSchema>
      if (rawAction === 'update') {
        const result =
          UserDomain.validators.UsersBulkUpdateRequestSchema.safeParse(rawBody)
        if (!result.success) {
          return res.status(400).json({
            error: 'Invalid update request format',
            details: result.error.issues
          })
        }
        validatedBody = result.data
      } else if (rawAction === 'delete') {
        const result =
          UserDomain.validators.UsersBulkDeleteRequestSchema.safeParse(rawBody)
        if (!result.success) {
          return res.status(400).json({
            error: 'Invalid delete request format',
            details: result.error.issues
          })
        }
        validatedBody = result.data
      } else {
        return res
          .status(400)
          .json({ error: 'Invalid action. Must be "update" or "delete"' })
      }

      const response =
        await res.locals.environment.userManagementController.bulkAction(
          rawAction,
          validatedBody,
          requestId,
          userId
        )

      logger.info({
        message: `Successful bulk ${rawAction} action`,
        requestId,
        userId
      })
      res.status(200).json(response)
    } catch (error: any) {
      logger.error({
        message: `Failed bulk ${rawAction} action`,
        requestId,
        userId,
        metadata: {
          error: error.message
        }
      })
      res.status(500).json({ error: `Failed bulk ${rawAction} action` })
    }
  }
)

export { router as userManagementRouter }
