import { Router } from 'express'

const router = Router()

/**
 * @swagger
 * /grant-access:
 *   get:
 *     summary: Generate a consent URL for granting access.
 *     responses:
 *       200:
 *         description: Successfully generated consent URL.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 url:
 *                   type: string
 *                   description: The generated consent URL.
 *       500:
 *         description: Internal Service Error.
 */
router.get('/grant-access', (_req, res) => {
  try {
    const url = res.locals.environment.entraController.generateConsentUrl()
    res.status(200).json({ url })
  } catch (err) {
    res.status(500).json({ error: 'Internal Service Error' })
  }
})

/**
 * @swagger
 * /validate:
 *   post:
 *     summary: Validate a tenant ID.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               tenant_id:
 *                 type: string
 *                 description: The tenant ID to validate.
 *     responses:
 *       200:
 *         description: Tenant validation successful.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   enum: [success]
 *       400:
 *         description: Missing tenant_id in request body.
 *       500:
 *         description: Tenant validation failed or unexpected error.
 */
router.post('/validate', async (req, res) => {
  const { tenant_id } = req.body

  if (!tenant_id) {
    res.status(400).json({ error: 'Missing tenant_id in request body' })
    return
  }

  try {
    const result =
      await res.locals.environment.entraController.validateTenant(tenant_id)

    res.status(200).json(result)
  } catch (err: any) {
    res.status(500).json({
      status: 'failure',
      error: err.message || 'Unexpected error'
    })
  }
  return
})

export { router as entraRouter }
