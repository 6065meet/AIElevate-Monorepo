// import express from 'express'
// import request from 'supertest'
// import { technicalIntegrationRouter } from '../../routes/technical-integration'
// import RestService from '../../services/RestService'
// 
// jest.mock('../../services/RestService')
// 
// describe('technicalIntegrationRouter', () => {
//   let app: express.Application
// 
//   beforeAll(() => {
//     app = express()
//     app.use(express.json())
//     app.use('/', technicalIntegrationRouter)
//   })
// 
//   beforeEach(() => {
//     jest.clearAllMocks()
//   })
// 
//   it('should return technical integration data', async () => {
//     const expectedData = {
//       technicalIntegration: [{ name: 'TEMP', id: 'Temp_TI' }]
//     }
//     ;(
//       RestService as jest.MockedClass<typeof RestService>
//     ).prototype.getTechnicalIntegration.mockResolvedValue(expectedData)
// 
//     const response = await request(app).get('/')
//     expect(response.status).toBe(200)
//     expect(response.body).toEqual(expectedData)
// 
//     expect(
//       (RestService as jest.MockedClass<typeof RestService>).prototype
//         .getTechnicalIntegration
//     ).toHaveBeenCalledWith({})
//   })
// })
