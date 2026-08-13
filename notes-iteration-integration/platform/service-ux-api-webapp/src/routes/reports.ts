import { type Request, type Response, Router } from 'express'
import type { ReportDomain } from '@/library-common-resources/validators/domains/Report'
import { requireAuth } from '../middlewares/requireAuth'
import { validate } from '../middlewares/validate'
import type { RequestWithAuth } from '../types/auth'
import type { ErrorResponse } from '../types/common'
import { createReportSchema, updateReportSchema } from '../validators/reports'

// Utility function to safely extract userId from authenticated request
const getUserId = (req: any): string => {
  return (req as RequestWithAuth).userId || ''
}

const router = Router()

router.use(requireAuth)

/**
 * @swagger
 * /reports/config:
 *   post:
 *     summary: Create a report configuration
 *     description: Creates a new report configuration entry
 *     tags:
 *       - Reports
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - report_name
 *               - url
 *               - recipients
 *               - frequency
 *               - time
 *               - time_zone
 *               - retention_days
 *             properties:
 *               report_name:
 *                 type: string
 *               url:
 *                 type: string
 *                 format: uri
 *               recipients:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: email
 *               frequency:
 *                 type: string
 *                 enum: [daily, weekly, monthly, quarterly]
 *               day_of_week:
 *                 type: string
 *               time:
 *                 type: string
 *               time_zone:
 *                 type: string
 *               retention_days:
 *                 type: integer
 *               report_url:
 *                 type: string
 *                 format: uri
 *     responses:
 *       '201':
 *         description: Report configuration created
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 report_id:
 *                   type: string
 *                 report_name:
 *                   type: string
 *                 url:
 *                   type: string
 *                   format: uri
 *                 recipients:
 *                   type: array
 *                   items:
 *                     type: string
 *                     format: email
 *                 frequency:
 *                   type: string
 *                   enum: [daily, weekly, monthly, quarterly]
 *                 day_of_week:
 *                   type: string
 *                 time:
 *                   type: string
 *                 time_zone:
 *                   type: string
 *                 secret_token:
 *                   type: string
 *                 retention_days:
 *                   type: integer
 *                 created_at:
 *                   type: string
 *                   format: date-time
 *                 updated_at:
 *                   type: string
 *                   format: date-time
 *                 report_url:
 *                   type: string
 *                   format: uri
 *       '400':
 *         description: Bad request
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.post(
  '/config',
  validate(createReportSchema),
  async (
    req: Request<
      unknown,
      ReportDomain.ReportConfig,
      ReportDomain.ReportCreateRequest
    >,
    res: Response<ReportDomain.ReportConfig | ErrorResponse>
  ) => {
    const requestId = (req.headers['x-request-id'] as string) || 'unknown'
    const userId = getUserId(req)
    try {
      const result = await res.locals.environment.reportController.create(
        req.body,
        requestId,
        userId
      )
      res.status(201).json(result)
    } catch (err: any) {
      res.status(400).json({ error: err.message })
    }
    return
  }
)

/**
 * @swagger
 * /reports/config/{report_id}:
 *   get:
 *     summary: Get a report configuration by ID
 *     description: Retrieves the report configuration for a given ID
 *     tags:
 *       - Reports
 *     parameters:
 *       - in: path
 *         name: report_id
 *         required: true
 *         schema:
 *           type: string
 *         description: The report configuration ID
 *     responses:
 *       '200':
 *         description: Report configuration retrieved
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 report_id:
 *                   type: string
 *                 report_name:
 *                   type: string
 *                 url:
 *                   type: string
 *                   format: uri
 *                 recipients:
 *                   type: array
 *                   items:
 *                     type: string
 *                     format: email
 *                 frequency:
 *                   type: string
 *                   enum: [daily, weekly, monthly, quarterly]
 *                 day_of_week:
 *                   type: string
 *                 time:
 *                   type: string
 *                 time_zone:
 *                   type: string
 *                 secret_token:
 *                   type: string
 *                 retention_days:
 *                   type: integer
 *                 created_at:
 *                   type: string
 *                   format: date-time
 *                 updated_at:
 *                   type: string
 *                   format: date-time
 *                 report_url:
 *                   type: string
 *                   format: uri
 *       '404':
 *         description: Report not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *       '500':
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.get(
  '/config/:report_id',
  async (
    req: Request<ReportDomain.ReportParams, ReportDomain.ReportConfig, any>,
    res: Response<ReportDomain.ReportConfig | ErrorResponse>
  ) => {
    const requestId = (req.headers['x-request-id'] as string) || 'unknown'
    const userId = getUserId(req)
    try {
      const result = await res.locals.environment.reportController.fetchOne(
        req.params.report_id,
        requestId,
        userId
      )
      if (!result) res.status(404).json({ error: 'Report not found' })
      else res.status(200).json(result)
    } catch (err: any) {
      res.status(500).json({ error: err.message })
    }
  }
)

/**
 * @swagger
 * /reports/configs:
 *   get:
 *     summary: Get all report configurations
 *     description: Fetches all available report configurations for the user
 *     tags:
 *       - Reports
 *     responses:
 *       '200':
 *         description: A list of report configurations
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   report_id:
 *                     type: string
 *                   report_name:
 *                     type: string
 *                   url:
 *                     type: string
 *                     format: uri
 *                   recipients:
 *                     type: array
 *                     items:
 *                       type: string
 *                       format: email
 *                   frequency:
 *                     type: string
 *                     enum: [daily, weekly, monthly, quarterly]
 *                   day_of_week:
 *                     type: string
 *                   time:
 *                     type: string
 *                   time_zone:
 *                     type: string
 *                   secret_token:
 *                     type: string
 *                   retention_days:
 *                     type: integer
 *                   created_at:
 *                     type: string
 *                     format: date-time
 *                   updated_at:
 *                     type: string
 *                     format: date-time
 *                   report_url:
 *                     type: string
 *                     format: uri
 *       '500':
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.get(
  '/configs',
  async (
    req: Request,
    res: Response<ReportDomain.ReportConfig[] | ErrorResponse>
  ) => {
    const requestId = (req.headers['x-request-id'] as string) || 'unknown'
    const userId = getUserId(req)
    try {
      const result = await res.locals.environment.reportController.fetchAll(
        requestId,
        userId
      )
      res.status(200).json(result)
    } catch (err: any) {
      res.status(500).json({ error: err.message })
    }
    return
  }
)

/**
 * @swagger
 * /reports/config/{report_id}:
 *   put:
 *     summary: Update a report configuration
 *     description: Updates the specified report configuration
 *     tags:
 *       - Reports
 *     parameters:
 *       - in: path
 *         name: report_id
 *         required: true
 *         schema:
 *           type: string
 *         description: The report configuration ID to update
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               report_name:
 *                 type: string
 *               url:
 *                 type: string
 *                 format: uri
 *               recipients:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: email
 *               frequency:
 *                 type: string
 *                 enum: [daily, weekly, monthly, quarterly]
 *               day_of_week:
 *                 type: string
 *               time:
 *                 type: string
 *               time_zone:
 *                 type: string
 *               retention_days:
 *                 type: integer
 *     responses:
 *       '200':
 *         description: Report configuration updated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 report_id:
 *                   type: string
 *                 report_name:
 *                   type: string
 *                 url:
 *                   type: string
 *                   format: uri
 *                 recipients:
 *                   type: array
 *                   items:
 *                     type: string
 *                     format: email
 *                 frequency:
 *                   type: string
 *                   enum: [daily, weekly, monthly, quarterly]
 *                 day_of_week:
 *                   type: string
 *                 time:
 *                   type: string
 *                 time_zone:
 *                   type: string
 *                 secret_token:
 *                   type: string
 *                 retention_days:
 *                   type: integer
 *                 created_at:
 *                   type: string
 *                   format: date-time
 *                 updated_at:
 *                   type: string
 *                   format: date-time
 *                 report_url:
 *                   type: string
 *                   format: uri
 *       '400':
 *         description: Invalid request
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *       '404':
 *         description: Report not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.put(
  '/config/:report_id',
  validate(updateReportSchema),
  async (
    req: Request<
      ReportDomain.ReportParams,
      ReportDomain.ReportConfig,
      ReportDomain.ReportUpdateRequest
    >,
    res: Response<ReportDomain.ReportConfig | ErrorResponse>
  ) => {
    const requestId = (req.headers['x-request-id'] as string) || 'unknown'
    const userId = getUserId(req)
    try {
      const result = await res.locals.environment.reportController.update(
        req.params.report_id,
        req.body,
        requestId,
        userId
      )
      if (!result) res.status(404).json({ error: 'Report not found' })
      else res.status(200).json(result)
    } catch (err: any) {
      res.status(400).json({ error: err.message })
    }
  }
)

/**
 * @swagger
 * /reports/config/{report_id}:
 *   delete:
 *     summary: Delete a report configuration
 *     description: Deletes the specified report configuration by ID
 *     tags:
 *       - Reports
 *     parameters:
 *       - in: path
 *         name: report_id
 *         required: true
 *         schema:
 *           type: string
 *         description: The report configuration ID to delete
 *     responses:
 *       '204':
 *         description: Report deleted successfully
 *       '404':
 *         description: Report not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *       '500':
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.delete(
  '/config/:report_id',
  async (
    req: Request<ReportDomain.ReportParams>,
    res: Response<null | ErrorResponse>
  ) => {
    const requestId = (req.headers['x-request-id'] as string) || 'unknown'
    const userId = getUserId(req)
    try {
      const success = await res.locals.environment.reportController.remove(
        req.params.report_id,
        requestId,
        userId
      )
      if (!success) res.status(404).json({ error: 'Report not found' })
      else res.status(204).send(null)
    } catch (err: any) {
      res.status(500).json({ error: err.message })
    }
  }
)

export { router as reportRouter }
