// import axios from 'axios'
// import express from 'express'
// import request from 'supertest'
// import { configurationSubMenuRouter } from '../routes/configuration-sub-menu'
// import RestService from '../services/RestService'
// import { UserService } from '../services/UserService'
// 
// describe('configurationSubMenuRouter', () => {
//   let app: express.Application
// 
//   beforeAll(() => {
//     process.env.API_GATEWAY_URL = 'http://fake.api'
//     process.env.AUTHENTICATION_INDEX = 'fakeIndex'
// 
//     app = express()
//     app.use(express.json())
//     app.use('/', configurationSubMenuRouter)
//   })
// 
//   beforeEach(() => {
//     jest.clearAllMocks()
//   })
// 
//   it('should return configuration data with authentication, userManagement, and technicalIntegration sections', async () => {
//     const authDocs = [
//       { name: 'Google', id: 'google' },
//       { name: 'Microsoft', id: 'microsoft' }
//     ]
//     axios.get.mockResolvedValue({ data: { docs: authDocs } })
// 
//     jest.spyOn(UserService.prototype, 'getUserManagement').mockResolvedValue({
//       UserManagement: [{ name: 'TEMP', id: 'Temp_UM' }]
//     })
// 
//     jest
//       .spyOn(RestService.prototype, 'getTechnicalIntegration')
//       .mockResolvedValue({
//         technicalIntegration: [{ name: 'TEMP', id: 'Temp_TI' }]
//       })
// 
//     const response = await request(app).get('/')
// 
//     const expectedAuthentication = [
//       { name: 'Status', id: 'status' },
//       { name: 'Google', id: 'google' },
//       { name: 'Microsoft', id: 'microsoft' }
//     ]
//     const expectedUserManagement = [{ name: 'TEMP', id: 'Temp_UM' }]
//     const expectedTechnicalIntegration = [{ name: 'TEMP', id: 'Temp_TI' }]
//     const expectedResponse = {
//       configuration: [
//         { authentication: expectedAuthentication },
//         { userManagement: expectedUserManagement },
//         { technicalIntegration: expectedTechnicalIntegration }
//       ]
//     }
// 
//     expect(response.status).toBe(200)
//     expect(response.body).toEqual(expectedResponse)
//   })
// 
//   it('should apply the filter query parameter to all sections', async () => {
//     const authDocs = [
//       { name: 'Google', id: 'google' },
//       { name: 'Microsoft', id: 'microsoft' }
//     ]
//     axios.get.mockResolvedValue({ data: { docs: authDocs } })
// 
//     jest.spyOn(UserService.prototype, 'getUserManagement').mockResolvedValue({
//       UserManagement: [{ name: 'TEMP', id: 'Temp_UM' }]
//     })
// 
//     jest
//       .spyOn(RestService.prototype, 'getTechnicalIntegration')
//       .mockResolvedValue({
//         technicalIntegration: [{ name: 'TEMP', id: 'Temp_TI' }]
//       })
// 
//     const filterQuery = 'm'
//     const response = await request(app).get(`/?filter=${filterQuery}`)
// 
//     const expectedAuthentication = [{ name: 'Microsoft', id: 'microsoft' }]
//     const expectedUserManagement = [{ name: 'TEMP', id: 'Temp_UM' }]
//     const expectedTechnicalIntegration = [{ name: 'TEMP', id: 'Temp_TI' }]
// 
//     const expectedResponse = {
//       configuration: [
//         { authentication: expectedAuthentication },
//         { userManagement: expectedUserManagement },
//         { technicalIntegration: expectedTechnicalIntegration }
//       ]
//     }
// 
//     expect(response.status).toBe(200)
//     expect(response.body).toEqual(expectedResponse)
//   })
// })
