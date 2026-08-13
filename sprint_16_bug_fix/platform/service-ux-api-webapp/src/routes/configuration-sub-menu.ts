import { type Request, type Response, Router } from 'express'

const router = Router()

/**
 * @swagger
 * /configuration-sub-menu:
 *   get:
 *     summary: Get configuration submenu
 *     description: Retrieves submenu configuration options, optionally filtered.
 *     tags: [ConfigurationSubMenu]
 *     parameters:
 *       - in: query
 *         name: filter
 *         schema:
 *           type: string
 *         required: false
 *         description: Optional filter string
 *     responses:
 *       200:
 *         description: Submenu configuration results
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 */
router.get('/', async (req: Request, res: Response) => {
  const params = {
    ...req.params,
    filter: req.query.filter ? String(req.query.filter) : undefined
  }
  const result =
    await res.locals.environment.restService.getConfigurationSubMenu(params)
  res.send(result)
})

export { router as configurationSubMenuRouter }
