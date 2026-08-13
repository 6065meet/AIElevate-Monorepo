import { type Request, type Response, Router } from 'express'
import type { TechnicalIntegrationRequest } from '../types/technical-integration'

const router = Router()

/**
 * @swagger
 * /technical-integration:
 *   get:
 *     summary: Get technical integration information
 *     description: "Returns system integration configuration. (Note: URL params not yet implemented.)"
 *     tags: [TechnicalIntegration]
 *     responses:
 *       200:
 *         description: Integration configuration retrieved successfully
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
  const params = req.params as TechnicalIntegrationRequest
  const result =
    await res.locals.environment.restService.getTechnicalIntegration(params)
  res.send(result)
})

export { router as technicalIntegrationRouter }
