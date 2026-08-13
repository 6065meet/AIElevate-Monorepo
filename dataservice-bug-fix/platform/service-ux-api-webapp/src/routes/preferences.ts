import { performance } from 'node:perf_hooks'
import { type Request, type Response, Router } from 'express'
import validator from 'validator'
import type { RequestWithAuth } from '../types/auth'

const router = Router()

/**
 * @swagger
 * /preferences/{email}:
 *   put:
 *     summary: Update user preferences
 *     description: Updates the preferences for a given user, identified by email.
 *     tags: [UserPreferences]
 *     parameters:
 *       - in: path
 *         name: email
 *         required: true
 *         schema:
 *           type: string
 *           format: email
 *         description: User's email address
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *             example:
 *               theme: "dark"
 *               notificationsEnabled: true
 *     responses:
 *       200:
 *         description: User preferences updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               example:
 *                 status: "success"
 *                 updatedFields:
 *                   theme: "dark"
 *       400:
 *         description: Invalid input or malformed request body
 *       500:
 *         description: Internal server error
 */
router.put('/:email', async (req: Request, res: Response): Promise<void> => {
  const logger = res.locals.environment.logger
  const start = performance.now()
  const { email } = req.params
  const preferences = req.body

  const requestId = (req.headers['x-request-id'] as string) || 'unknown'
  const userId = (req as RequestWithAuth).userId

  if (
    !email ||
    typeof preferences !== 'object' ||
    preferences === null ||
    Array.isArray(preferences)
  ) {
    logger.warn({
      message: 'Invalid request body or email',
      requestId,
      userId,
      metadata: {
        email,
        bodyType: typeof preferences
      }
    })

    res.status(400).json({
      error: 'Invalid request body. Expected a JSON object of key-value pairs.'
    })
    return
  }

  try {
    const gatewayResponse =
      await res.locals.environment.userService.updateUserPreferences(
        email,
        preferences,
        requestId,
        userId
      )

    const duration = `${(performance.now() - start).toFixed(2)}ms`
    logger.info({
      message: 'User preferences updated',
      requestId,
      userId,
      metadata: {
        email,
        duration
      }
    })

    res.status(200).json(gatewayResponse)
  } catch (error: any) {
    const duration = `${(performance.now() - start).toFixed(2)}ms`
    logger.error({
      message: 'Failed to update user preferences',
      requestId,
      userId,
      metadata: {
        email,
        duration,
        error: error.message
      }
    })

    res.status(500).json({ error: 'Failed to update user preferences' })
  }
})

/**
 * @swagger
 * /preferences/{email}:
 *   get:
 *     summary: Retrieve user preferences
 *     description: Fetches the saved preferences for a given user by email.
 *     tags: [UserPreferences]
 *     parameters:
 *       - in: path
 *         name: email
 *         required: true
 *         schema:
 *           type: string
 *           format: email
 *         description: User's email address
 *     responses:
 *       200:
 *         description: User preferences retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 email:
 *                   type: string
 *                   format: email
 *                 theme:
 *                   type: string
 *                 notifications_enabled:
 *                   type: boolean
 *                 default_organization:
 *                   type: string
 *                 preferred_language:
 *                   type: string
 *                 sidebar_collapsed:
 *                   type: boolean
 *                 last_updated:
 *                   type: string
 *                   format: date-time
 *               example:
 *                 email: "jane.doe@ailevate.com"
 *                 theme: "dark"
 *                 notifications_enabled: true
 *                 default_organization: "johns-hopkins-hospital"
 *                 preferred_language: "en"
 *                 sidebar_collapsed: false
 *                 last_updated: "2025-04-07T14:23:00Z"
 *       400:
 *         description: Invalid email format
 *       404:
 *         description: Preferences not found for the user
 *       500:
 *         description: Internal server error
 */
router.get('/:email', async (req: Request, res: Response): Promise<void> => {
  const logger = res.locals.environment.logger
  const start = performance.now()
  const rawEmail = req.params.email
  const email = rawEmail?.toLowerCase()

  const requestId = (req.headers['x-request-id'] as string) || 'unknown'
  const userId = (req as RequestWithAuth).userId

  if (!email || !validator.isEmail(email)) {
    logger.warn({
      message: 'Invalid or missing email parameter in request',
      requestId,
      userId,
      metadata: {
        email: rawEmail
      }
    })

    res.status(400).json({ error: 'Invalid email format' })
    return
  }

  try {
    const preferences =
      await res.locals.environment.userService.getUserPreferences(
        email,
        requestId,
        userId
      )

    const duration = `${(performance.now() - start).toFixed(2)}ms`
    logger.info({
      message: 'User preferences retrieved',
      requestId,
      userId,
      metadata: {
        email,
        duration
      }
    })

    res.status(200).json(preferences)
  } catch (error: any) {
    const duration = `${(performance.now() - start).toFixed(2)}ms`

    if (error.message.includes('404')) {
      logger.warn({
        message: 'User preferences not found',
        requestId,
        userId,
        metadata: {
          email,
          duration
        }
      })
      res.status(404).json({ message: 'User preferences not found' })
    } else {
      logger.error({
        message: 'Failed to retrieve user preferences',
        requestId,
        userId,
        metadata: {
          email,
          duration,
          error: error.message
        }
      })
      res.status(500).json({ error: 'Failed to retrieve user preferences' })
    }
  }
})

export { router as preferencesRouter }
