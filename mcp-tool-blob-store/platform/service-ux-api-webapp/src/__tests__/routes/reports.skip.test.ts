// import bodyParser from 'body-parser'
// import express, { type Express } from 'express'
// import request from 'supertest'

// // Mock middleware
// jest.mock(
//   'express-rate-limit',
//   () => () => (req: any, res: any, next: any) => next()
// )
// jest.mock('../../middlewares/requireAuth', () => ({
//   requireAuth: (req: any, res: any, next: any) => {
//     req.user = { user: { email: req.headers['x-email'] } }
//     // Mock the requireAuth middleware to set userId like the real middleware does
//     req.userId =
//       req.user?.user?.email || (req.headers['x-user-id'] as string) || undefined
//     next()
//   }
// }))

// // Mock controller
// const mockReportController = {
//   create: jest.fn(),
//   fetchOne: jest.fn(),
//   fetchAll: jest.fn(),
//   update: jest.fn(),
//   remove: jest.fn()
// }
// jest.mock('../../controllers/ReportController', () => {
//   return {
//     ReportController: jest.fn(() => mockReportController)
//   }
// })

// import { reportRouter } from '../../routes/reports'

// describe('Report Routes', () => {
//   let app: Express

//   beforeAll(() => {
//     app = express()
//     app.use(bodyParser.json())
//     app.use('/reports', reportRouter)
//   })

//   beforeEach(() => {
//     jest.clearAllMocks()
//   })

//   const headers = {
//     'x-request-id': 'req-123',
//     'x-user-id': 'user-abc'
//   }

//   const sampleReport = {
//     report_id: 'abc123',
//     report_name: 'Weekly Report',
//     url: 'https://example.com/report.pdf',
//     recipients: ['me@example.com'],
//     frequency: 'weekly',
//     day_of_week: 'Monday',
//     time: '09:00',
//     time_zone: 'UTC',
//     secret_token: 'tok',
//     retention_days: 30,
//     created_at: '2025-05-27T18:23:54.001Z',
//     updated_at: '2025-05-27T18:23:54.001Z',
//     report_url: 'https://reports.local/view/abc123?token=tok'
//   }

//   const validInput = {
//     ...sampleReport,
//     report_id: undefined,
//     created_at: undefined,
//     updated_at: undefined
//   }

//   describe('POST /reports/config', () => {
//     it('creates a report config', async () => {
//       const validInput = {
//         report_name: 'Weekly Report',
//         url: 'https://example.com/report.pdf',
//         recipients: ['me@example.com'],
//         frequency: 'weekly',
//         day_of_week: 'Monday',
//         time: '09:00',
//         time_zone: 'America/New_York',
//         retention_days: 30
//       }

//       const sampleReport = {
//         ...validInput,
//         report_id: 'abc123',
//         created_at: '2025-05-27T18:23:54.001Z',
//         updated_at: '2025-05-27T18:23:54.001Z'
//       }

//       mockReportController.create.mockResolvedValue(sampleReport)

//       const res = await request(app)
//         .post('/reports/config')
//         .set(headers)
//         .send(validInput)

//       expect(res.status).toBe(201)
//       expect(res.body).toEqual(sampleReport)
//       expect(mockReportController.create).toHaveBeenCalledWith(
//         validInput,
//         'req-123',
//         'user-abc'
//       )
//     })

//     it('returns 400 on controller error', async () => {
//       // Use a valid payload to pass Joi validation
//       const validRequest = {
//         report_name: 'Failing Report',
//         url: 'https://example.com/report.pdf',
//         recipients: ['me@example.com'],
//         frequency: 'weekly',
//         day_of_week: 'Monday',
//         time: '09:00',
//         time_zone: 'America/New_York',
//         retention_days: 30
//       }

//       mockReportController.create.mockRejectedValue(new Error('bad input'))

//       const res = await request(app)
//         .post('/reports/config')
//         .set(headers)
//         .send(validRequest)

//       expect(res.status).toBe(400)
//       expect(res.body).toEqual({ error: 'bad input' })
//     })

//     it('returns 400 if required fields are missing', async () => {
//       const res = await request(app)
//         .post('/reports/config')
//         .set(headers)
//         .send({})

//       expect(res.status).toBe(400)
//       expect(res.body).toHaveProperty('error')
//     })

//     it('returns 400 if frequency is weekly but day_of_week is missing', async () => {
//       const { day_of_week, ...invalid } = validInput

//       const res = await request(app)
//         .post('/reports/config')
//         .set(headers)
//         .send(invalid)

//       expect(res.status).toBe(400)
//       expect(res.body).toHaveProperty('error')
//     })

//     it('returns 400 for invalid time or timezone', async () => {
//       const res = await request(app)
//         .post('/reports/config')
//         .set(headers)
//         .send({
//           ...validInput,
//           time: '25:99',
//           time_zone: 'Invalid/Zone'
//         })

//       expect(res.status).toBe(400)
//       expect(res.body).toHaveProperty('error')
//     })
//   })

//   describe('GET /reports/config/:report_id', () => {
//     it('returns the report config', async () => {
//       mockReportController.fetchOne.mockResolvedValue(sampleReport)

//       const res = await request(app).get('/reports/config/abc123').set(headers)

//       expect(res.status).toBe(200)
//       expect(res.body).toEqual(sampleReport)
//       expect(mockReportController.fetchOne).toHaveBeenCalledWith(
//         'abc123',
//         'req-123',
//         'user-abc'
//       )
//     })

//     it('returns 404 if not found', async () => {
//       mockReportController.fetchOne.mockResolvedValue(null)

//       const res = await request(app).get('/reports/config/missing').set(headers)

//       expect(res.status).toBe(404)
//       expect(res.body).toEqual({ error: 'Report not found' })
//     })

//     it('returns 500 on controller error', async () => {
//       mockReportController.fetchOne.mockRejectedValue(new Error('fail'))

//       const res = await request(app).get('/reports/config/fail').set(headers)

//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({ error: 'fail' })
//     })
//   })

//   describe('GET /reports/configs', () => {
//     it('returns all configs', async () => {
//       mockReportController.fetchAll.mockResolvedValue([sampleReport])

//       const res = await request(app).get('/reports/configs').set(headers)

//       expect(res.status).toBe(200)
//       expect(res.body).toEqual([sampleReport])
//       expect(mockReportController.fetchAll).toHaveBeenCalledWith(
//         'req-123',
//         'user-abc'
//       )
//     })

//     it('returns 500 on controller error', async () => {
//       mockReportController.fetchAll.mockRejectedValue(new Error('fail'))

//       const res = await request(app).get('/reports/configs').set(headers)

//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({ error: 'fail' })
//     })
//   })

//   describe('PUT /reports/config/:report_id', () => {
//     it('updates a report config', async () => {
//       const updated = {
//         ...sampleReport,
//         report_name: 'Updated',
//         frequency: 'weekly',
//         day_of_week: 'Monday'
//       }

//       mockReportController.update.mockResolvedValue(updated)

//       const res = await request(app)
//         .put('/reports/config/abc123')
//         .set(headers)
//         .send({
//           report_name: 'Updated',
//           frequency: 'weekly',
//           day_of_week: 'Monday'
//         })

//       expect(res.status).toBe(200)
//       expect(res.body).toEqual(updated)
//     })

//     it('returns 404 if not found', async () => {
//       mockReportController.update.mockResolvedValue(null)

//       const res = await request(app)
//         .put('/reports/config/missing')
//         .set(headers)
//         .send({
//           report_name: 'None',
//           frequency: 'weekly',
//           day_of_week: 'Monday'
//         })

//       expect(res.status).toBe(404)
//       expect(res.body).toEqual({ error: 'Report not found' })
//     })

//     it('returns 400 on controller error', async () => {
//       mockReportController.update.mockRejectedValue(new Error('bad update'))

//       const res = await request(app)
//         .put('/reports/config/abc123')
//         .set(headers)
//         .send({
//           report_name: 'Oops',
//           frequency: 'weekly',
//           day_of_week: 'Monday'
//         })

//       expect(res.status).toBe(400)
//       expect(res.body).toEqual({ error: 'bad update' })
//     })

//     it('returns 400 for invalid update input (bad time)', async () => {
//       const res = await request(app)
//         .put('/reports/config/abc123')
//         .set(headers)
//         .send({ time: '99:99' })

//       expect(res.status).toBe(400)
//       expect(res.body).toHaveProperty('error')
//     })

//     it('returns 400 if frequency is weekly but day_of_week is missing', async () => {
//       const res = await request(app)
//         .put('/reports/config/abc123')
//         .set(headers)
//         .send({ frequency: 'weekly' })

//       expect(res.status).toBe(400)
//       expect(res.body).toHaveProperty('error')
//     })
//   })

//   describe('DELETE /reports/config/:report_id', () => {
//     it('returns 204 on success', async () => {
//       mockReportController.remove.mockResolvedValue(true)

//       const res = await request(app)
//         .delete('/reports/config/abc123')
//         .set(headers)

//       expect(res.status).toBe(204)
//     })

//     it('returns 404 if not found', async () => {
//       mockReportController.remove.mockResolvedValue(false)

//       const res = await request(app)
//         .delete('/reports/config/missing')
//         .set(headers)

//       expect(res.status).toBe(404)
//       expect(res.body).toEqual({ error: 'Report not found' })
//     })

//     it('returns 500 on controller error', async () => {
//       mockReportController.remove.mockRejectedValue(new Error('delete fail'))

//       const res = await request(app)
//         .delete('/reports/config/abc123')
//         .set(headers)

//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({ error: 'delete fail' })
//     })
//   })
// })
