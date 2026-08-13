import { Router } from 'express'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { UserPreferencesDomain } from '@/library-common-resources/validators/domains/UserPreferences'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireAuth } from '@/src/middlewares/requireAuth'

const router = Router()

router.use(requireAuth)

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

/**
 * @swagger
 * /user_preferences:
 *   get:
 *     summary: Get user preferences
 *     description: Retrieves all preferences for the authenticated user.
 *     tags:
 *       - User Preferences
 *     responses:
 *       200:
 *         description: User preferences retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               additionalProperties: true
 *       500:
 *         description: Failed to retrieve user preferences
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.get(
  '/',
  withValidators({
    method: 'get',
    path: '/user_preferences',
    summary: 'Get user preferences',
    response: {
      description: 'User preferences retrieved successfully',
      schema: UserPreferencesDomain.validators.UserPreferencesGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully obtained user preferences',
      onError: 'Error getting user preferences'
    }
  })(async ({ send, locals, userContext }) => {
    if (!userContext.userId) {
      throw new Error('UserId is required')
    }

    const result =
      await locals.environment.userPreferencesController.getParsedUserPreferences(
        userContext.userId,
        userContext.requestId
      )

    send(result)
  })
)

/**
 * @swagger
 * /user_preferences/{preferenceName}:
 *   get:
 *     summary: Get one user preference
 *     description: Retrieves a specific preference by name for the authenticated user.
 *     tags:
 *       - User Preferences
 *     parameters:
 *       - in: path
 *         name: preferenceName
 *         required: true
 *         schema:
 *           type: string
 *         description: The name of the preference to retrieve
 *     responses:
 *       200:
 *         description: User preference retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *       404:
 *         description: User preference not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *       500:
 *         description: Failed to retrieve user preference
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.get(
  '/:preferenceName',
  withValidators({
    method: 'get',
    path: '/user_preferences/:preferenceName',
    summary: 'Get one user preference',
    params: {
      description: 'Parameters for retrieving a specific user preference',
      schema: UserPreferencesDomain.validators.UserPreferenceGetParamsSchema
    },
    response: {
      description: 'User preference retrieved successfully',
      schema: UserPreferencesDomain.validators.UserPreferenceGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully obtained user preference',
      onError: 'Error getting user preference'
    }
  })(async ({ params, send, sendNotFoundError, locals, userContext }) => {
    if (!userContext.userId) {
      throw new Error('UserId is required')
    }

    const result =
      await locals.environment.userPreferencesController.getOneParsedUserPreference(
        userContext.userId,
        params.preferenceName,
        userContext.requestId
      )

    if (!result) {
      return sendNotFoundError({ error: 'User preference not found' })
    }

    send(result)
  })
)

/**
 * @swagger
 * /user_preferences/{preferenceName}:
 *   put:
 *     summary: Update user preference
 *     description: Updates or creates a specific preference by name for the authenticated user.
 *     tags:
 *       - User Preferences
 *     parameters:
 *       - in: path
 *         name: preferenceName
 *         required: true
 *         schema:
 *           type: string
 *         description: The name of the preference to update
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               value:
 *                 type: object
 *                 additionalProperties: true
 *             example:
 *               value: { theme: "dark" }
 *     responses:
 *       200:
 *         description: User preference updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *       400:
 *         description: Invalid input or malformed request body
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *       500:
 *         description: Internal server error
 */
router.put(
  '/:preferenceName',
  withValidators({
    method: 'put',
    path: '/user_preferences/:preferenceName',
    summary: 'Update user preference',
    params: {
      description: 'Parameters for updating a specific user preference',
      schema: UserPreferencesDomain.validators.UserPreferenceUpsertParamsSchema
    },
    body: {
      description: 'User preference to be updated',
      schema: UserPreferencesDomain.validators.UserPreferenceUpsertRequestSchema
    },
    response: {
      description: 'User preference updated successfully',
      schema: CommonDomain.validators.DefaultCreateOrUpdateCommonResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully updated user preference',
      onError: 'Error updating user preference'
    }
  })(async ({ send, params, body, locals, userContext }) => {
    if (!userContext.userId) {
      throw new Error('UserId is required')
    }

    const result =
      await locals.environment.userPreferencesController.upsertUserPreference(
        params.preferenceName,
        body.value,
        userContext.userId,
        userContext.requestId
      )

    send(result)
  })
)

/**
 * @swagger
 * /user_preferences/{preferenceName}:
 *   delete:
 *     summary: Delete a user preference
 *     description: Deletes a specific preference by name for the authenticated user.
 *     tags:
 *       - User Preferences
 *     parameters:
 *       - in: path
 *         name: preferenceName
 *         required: true
 *         schema:
 *           type: string
 *         description: The name of the preference to delete
 *     responses:
 *       200:
 *         description: User preference deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *       404:
 *         description: User preference not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *       500:
 *         description: Internal server error
 */
router.delete(
  '/:preferenceName',
  withValidators({
    method: 'delete',
    path: '/user_preferences/:preferenceName',
    summary: 'Delete a user preference',
    params: {
      description: 'User preference to be deleted',
      schema: UserPreferencesDomain.validators.UserPreferenceDeleteParamsSchema
    },
    response: {
      description: 'User preference deleted successfully',
      schema:
        UserPreferencesDomain.validators.UserPreferenceDeleteResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully deleted user preferences',
      onError: 'Error deleting user preferences'
    }
  })(async ({ send, params, locals, userContext }) => {
    if (!userContext.userId) {
      throw new Error('UserId is required')
    }

    const result =
      await locals.environment.userPreferencesController.deleteUserPreference(
        params.preferenceName,
        userContext.userId,
        userContext.requestId
      )

    send(result)
  })
)

export { router as userPreferencesRouter }
