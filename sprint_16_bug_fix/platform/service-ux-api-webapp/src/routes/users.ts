import { type Request, type Response, Router } from 'express'
import { UserDomain } from '@/library-common-resources/validators/domains/User'
import { requireAuth } from '../middlewares/requireAuth'
import { validateBody } from '../middlewares/validate'
import { validateEmailParam } from '../middlewares/validateParams'
import type { RequestWithAuth } from '../types/auth'

const router = Router()

router.use(requireAuth)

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
 *     parameters:
 *       - in: header
 *         name: x-request-id
 *         schema:
 *           type: string
 *         description: Request ID for tracking (optional)
 *       - in: header
 *         name: x-user-id
 *         schema:
 *           type: string
 *         description: User ID for tracking (optional)
 *     responses:
 *       200:
 *         description: User profile retrieved successfully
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
 *       401:
 *         description: Unauthorized - User not authenticated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Unauthorized"
 *       404:
 *         description: User profile not found
 *         content:
 *           application/json:
 *             schema:
 *               type: null
 *               example: null
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Incomplete user profile"
 */
router.get('/profile', async (req, res) => {
  const email = (req as any).user?.user?.email?.toLowerCase()
  const requestId = (req.headers['x-request-id'] as string) || 'unknown'
  const userId = (req as RequestWithAuth).userId

  if (!email) {
    res.status(500).json({ error: 'Incomplete user profile' })
    return
  }

  try {
    const userData = await res.locals.environment.userController.getUserProfile(
      {
        email,
        requestId,
        userId
      }
    )

    if (!userData) {
      res.status(404).json(null)
      return
    }

    res.status(200).json(userData)
  } catch (err) {
    res
      .status(500)
      .json({ error: 'Controller error while processing GET /profile' })
  }
})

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
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *       500:
 *         description: Controller error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */

router.get('/accounts', async (req, res) => {
  const requestId = (req.headers['x-request-id'] as string) || 'unknown'
  const userId = (req as RequestWithAuth).userId

  try {
    const userData = await res.locals.environment.userController.getAllAccounts(
      {
        requestId,
        userId
      }
    )

    if (!userData) {
      res.status(404).json(null)
      return
    }

    res.status(200).json(userData)
  } catch (err) {
    res
      .status(500)
      .json({ error: 'Controller error while processing GET /accounts' })
  }
})

router.get('/user-management', async (req, res) => {
  try {
    const result =
      await res.locals.environment.userController.getUserManagement({
        params: req.params
      })
    res.status(200).json(result)
  } catch {
    res.status(500).json({ error: 'Failed to fetch user management data' })
  }
})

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
 *       400:
 *         description: Invalid email address
 *       404:
 *         description: User not found
 *       500:
 *         description: Controller error
 */
router.get(
  '/:email',
  validateEmailParam(),
  async (req: Request, res: Response) => {
    const email = req.params.email // Now guaranteed to be valid and lowercase
    const requestId = (req.headers['x-request-id'] as string) || 'unknown'
    const userId = (req as RequestWithAuth).userId

    try {
      const userData =
        await res.locals.environment.userController.getUserByEmail({
          email,
          requestId,
          userId
        })

      if (!userData) {
        res.status(404).json(null)
        return
      }

      res.status(200).json(userData)
    } catch (err) {
      res
        .status(500)
        .json({ error: 'Controller error while processing GET /:email' })
    }
  }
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
 *       400:
 *         description: Invalid email or user data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *       500:
 *         description: Controller error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */

router.post(
  '/:email',
  validateEmailParam(),
  validateBody(UserDomain.validators.UserCreateRequestSchema),
  async (req, res) => {
    const logger = res.locals.environment.logger
    const start = performance.now()
    const requestId = (req.headers['x-request-id'] as string) || 'unknown'
    const userId = (req as RequestWithAuth).userId
    const email = req.params.email

    const userData: UserDomain.UserCreateRequest = req.body

    try {
      const result =
        await res.locals.environment.userController.createorUpdateUser({
          email,
          reqBody: userData,
          requestId,
          userId
        })
      res.status(200).json(result)
    } catch (error) {
      const duration = `${(performance.now() - start).toFixed(2)}ms`
      const statusCode = (error as any)?.status || 500
      const errorMessage =
        error instanceof Error ? error.message : String(error)

      logger.error({
        message: 'Failed to create or update user',
        requestId,
        userId,
        metadata: {
          duration,
          error: errorMessage
        }
      })

      res.status(statusCode).json({
        error: `Error while creating/updating user: ${errorMessage}`
      })
    }
  }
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
 *       400:
 *         description: Invalid email address
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *       404:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *       500:
 *         description: Controller error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */

router.delete('/:email', async (req: Request, res: Response) => {
  const logger = res.locals.environment.logger
  const start = performance.now()
  const email = req.params.email
  const requestId = (req.headers['x-request-id'] as string) || 'unknown'
  const userId = (req as RequestWithAuth).userId

  try {
    const results =
      await res.locals.environment.userController.deleteUserByEmail({
        email,
        requestId,
        userId
      })

    const duration = `${(performance.now() - start).toFixed(2)}ms`
    logger.info({
      message: `Deleted user: ${email}`,
      requestId,
      userId,
      metadata: {
        duration
      }
    })

    res.status(200).json(results)
  } catch (error) {
    const duration = `${(performance.now() - start).toFixed(2)}ms`
    const errorMessage = error instanceof Error ? error.message : String(error)
    const statusCode = (error as any)?.status || 500
    logger.error({
      message: 'Failed to delete user',
      requestId,
      userId,
      metadata: {
        email,
        duration,
        error: error instanceof Error ? error.message : String(error)
      }
    })
    res
      .status(statusCode)
      .json({ error: `Error deleting user: ${email}. ${errorMessage}` })
  }
})

export { router as userRouter }
