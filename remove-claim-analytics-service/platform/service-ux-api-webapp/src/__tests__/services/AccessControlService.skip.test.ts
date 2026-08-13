// import axios from 'axios'
// import { logger } from '../../lib/logger'
// import { AccessControlService } from '../../services/AccessControlService'
// 
// jest.mock('../../lib/logger', () => ({
//   logger: {
//     info: jest.fn(),
//     error: jest.fn()
//   }
// }))
// 
// describe('AccessControlService', () => {
//   const requestId = 'req-xyz'
//   let mockGetDocument: jest.Mock
//   let service: AccessControlService
// 
//   beforeEach(() => {
//     jest.clearAllMocks()
//     mockGetDocument = jest.fn().mockResolvedValue({
//       properties: {
//         domain_settings: { active: false, domains: [] },
//         ip_settings: { active: false, ips: [] }
//       }
//     })
//     service = new AccessControlService(
//       { getDocument: mockGetDocument } as any,
//       requestId
//     )
//   })
// 
//   describe('refreshConfig success', () => {
//     beforeEach(async () => {
//       mockGetDocument.mockResolvedValueOnce({
//         properties: {
//           domainSettings: {
//             active: true,
//             domains: [{ domain: 'foo.com' }, { domain: 'BAR.COM' }]
//           },
//           ipSettings: {
//             active: true,
//             ips: [{ ip: '192.168.1.0/24' }, { ip: '::1/128' }]
//           }
//         }
//       })
//       await service.refreshConfig()
//     })
// 
//     it('logs info with correct metadata', () => {
//       expect(logger.info).toHaveBeenCalledWith({
//         message: '[AccessControl] domainIsActive=true ipIsActive=true',
//         requestId,
//         metadata: {
//           domains: ['foo.com', 'bar.com'],
//           ips: ['192.168.1.0/24', '0:0:0:0:0:0:0:1/128']
//         }
//       })
//     })
// 
//     describe('isEmailDomainAllowed', () => {
//       it('allows emails from allowed domains (case-insensitive)', () => {
//         expect(service.isEmailDomainAllowed('a@foo.com')).toBe(true)
//         expect(service.isEmailDomainAllowed('b@BAR.COM')).toBe(true)
//       })
// 
//       it('rejects emails from disallowed or malformed addresses', () => {
//         expect(service.isEmailDomainAllowed('c@baz.com')).toBe(false)
//         expect(service.isEmailDomainAllowed('not-an-email')).toBe(false)
//         expect(service.isEmailDomainAllowed('a@b@c.com')).toBe(false)
//       })
//     })
// 
//     describe('isIpAllowed', () => {
//       it('allows IPs inside the configured ranges', () => {
//         expect(service.isIpAllowed('192.168.1.5')).toBe(true)
//         expect(service.isIpAllowed('::1')).toBe(true)
//       })
// 
//       it('rejects IPs outside the ranges or invalid strings', () => {
//         expect(service.isIpAllowed('192.168.2.1')).toBe(false)
//         expect(service.isIpAllowed('::2')).toBe(false)
//         expect(service.isIpAllowed('invalid-ip')).toBe(false)
//       })
//     })
//   })
// 
//   describe('refreshConfig default masks', () => {
//     beforeEach(async () => {
//       mockGetDocument.mockResolvedValueOnce({
//         properties: {
//           domainSettings: { active: true, domains: [] },
//           ipSettings: {
//             active: true,
//             ips: [{ ip: '10.0.0.0' }, { ip: 'FE80::1' }]
//           }
//         }
//       })
//       await service.refreshConfig()
//     })
// 
//     it('defaults IPv4 mask to /32 and IPv6 mask to /128 when bits missing', () => {
//       expect(logger.info).toHaveBeenCalledWith({
//         message: '[AccessControl] domainIsActive=true ipIsActive=true',
//         requestId,
//         metadata: {
//           domains: [],
//           ips: ['10.0.0.0/32', 'fe80:0:0:0:0:0:0:1/128']
//         }
//       })
//     })
//   })
// 
//   describe('refreshConfig error', () => {
//     beforeEach(async () => {
//       mockGetDocument.mockRejectedValueOnce(new Error('db error'))
//       await service.refreshConfig()
//     })
// 
//     it('logs an error on failure', () => {
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Failed to refresh access control settings',
//         requestId,
//         error: 'db error'
//       })
//     })
// 
//     it('falls back to allowing all emails and IPs', () => {
//       expect(service.isEmailDomainAllowed('any@domain.com')).toBe(true)
//       expect(service.isIpAllowed('anything')).toBe(true)
//     })
//   })
// 
//   describe('refreshConfig with inactive settings', () => {
//     beforeEach(async () => {
//       mockGetDocument.mockResolvedValueOnce({
//         properties: {
//           domain_settings: { active: false, domains: [{ domain: 'foo.com' }] },
//           ip_settings: { active: false, ips: [{ ip: '192.168.1.0/24' }] }
//         }
//       })
//       await service.refreshConfig()
//     })
// 
//     it('always allows emails when domainActive is false', () => {
//       expect(service.isEmailDomainAllowed('user@foo.com')).toBe(true)
//       expect(service.isEmailDomainAllowed('user@unknown.com')).toBe(true)
//     })
// 
//     it('always allows IPs when ipActive is false', () => {
//       expect(service.isIpAllowed('192.168.1.5')).toBe(true)
//       expect(service.isIpAllowed('not-an-ip')).toBe(true)
//     })
//   })
// })
