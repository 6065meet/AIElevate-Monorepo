import { Router } from 'express'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { UserDomain } from '@/library-common-resources/validators/domains/User'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireAuth } from '../middlewares/requireAuth'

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
 * /user_management/roles:
 *   get:
 *     summary: Retrieve all roles with user counts
 *     description: >
 *       Returns every role along with how many users are assigned to each.
 *       Protected endpoint; requires a valid session or token.
 *     tags:
 *       - UserManagement
 *     responses:
 *       200:
 *         description: Roles retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UserRolesResponse'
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
  })(async ({ locals, send, userContext }) => {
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
  })(async ({ query, body, locals, send, userContext }) => {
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
 * /user_management/bulk/update:
 *   post:
 *     summary: Perform a bulk update on users
 *     description: Modifies user properties for multiple users
 *     tags:
 *       - UserManagement
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - emails
 *             properties:
 *               emails:
 *                 type: array
 *                 description: List of user email addresses to update
 *                 items:
 *                   type: string
 *               properties:
 *                 type: object
 *                 description: Key-value map of user fields to update
 *                 additionalProperties: true
 *                 example:
 *                   roles: ["role_admin"]
 *                   active: true
 *     responses:
 *       200:
 *         description: Bulk update result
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
 *                   example: 0
 *                 failed:
 *                   type: integer
 *                   example: 1
 *                 errors:
 *                   type: array
 *                   items:
 *                     type: object
 *                     additionalProperties: true
 */
router.post(
  '/bulk/update',
  withValidators({
    method: 'post',
    path: '/user_management/bulk/update',
    summary: 'Perform a bulk update on users',
    body: {
      schema: UserDomain.validators.UsersBulkUpdateRequestSchema
    },
    response: {
      schema: UserDomain.validators.UsersBulkUpdateResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully completed bulk update action',
      onError: 'Error performing bulk update action'
    }
  })(async ({ body, locals, send, userContext }) => {
    const response =
      await locals.environment.userManagementController.bulkUpdateWithOrgSync(
        body,
        userContext.requestId,
        userContext.userId
      )

    send(response)
  })
)

/**
 * @swagger
 * /user_management/bulk/delete:
 *   post:
 *     summary: Perform a bulk delete on users
 *     description: Deletes multiple users by email addresses
 *     tags:
 *       - UserManagement
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - emails
 *             properties:
 *               emails:
 *                 type: array
 *                 description: List of user email addresses to delete
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Bulk delete result
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [success, deleted, failed, errors]
 *               properties:
 *                 success:
 *                   type: integer
 *                   example: 0
 *                 deleted:
 *                   type: integer
 *                   example: 2
 *                 failed:
 *                   type: integer
 *                   example: 1
 *                 errors:
 *                   type: array
 *                   items:
 *                     type: object
 *                     additionalProperties: true
 */
router.post(
  '/bulk/delete',
  withValidators({
    method: 'post',
    path: '/user_management/bulk/delete',
    summary: 'Perform a bulk delete on users',
    body: {
      schema: UserDomain.validators.UsersBulkDeleteRequestSchema
    },
    response: {
      schema: UserDomain.validators.UsersBulkDeleteResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully completed bulk delete action',
      onError: 'Error performing bulk delete action'
    }
  })(async ({ body, locals, send, userContext }) => {
    const response =
      await locals.environment.userManagementController.bulkDeleteWithOrgSync(
        body,
        userContext.requestId,
        userContext.userId
      )

    send(response)
  })
)

export { router as userManagementRouter }
