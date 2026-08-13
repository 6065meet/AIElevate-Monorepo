import request from 'supertest'
import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('true-pay routes', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
  })

  describe('GET /true-pay/contracts/:contractId/modifiers/distinct-values', () => {
    it('success: returns distinct field values', async () => {
      const distinctValuesResponse: CommonDomain.DistinctFieldValuesResponse = {
        values: ['modifier-1', 'modifier-2', 'modifier-3']
      }

      testEnvironment.spies.contractsController
        .spyFor('getContractModifiersDistinctFieldValues')
        .mockResolvedValue(distinctValuesResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/true-pay/contracts/contract-123/modifiers/distinct-values')
        .query({ field: 'modifier_code', size: '100' })
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(distinctValuesResponse)
      expect(
        testEnvironment.spies.contractsController.spyFor(
          'getContractModifiersDistinctFieldValues'
        )
      ).toHaveBeenCalled()
    })

    it('success: returns empty array when NotFoundError is thrown', async () => {
      testEnvironment.spies.contractsController
        .spyFor('getContractModifiersDistinctFieldValues')
        .mockRejectedValue(new NotFoundError('Contract not found'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/true-pay/contracts/contract-123/modifiers/distinct-values')
        .query({ field: 'modifier_code', size: '100' })
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual({ values: [] })
    })

    it('error: returns 500 on non-NotFoundError errors', async () => {
      testEnvironment.spies.contractsController
        .spyFor('getContractModifiersDistinctFieldValues')
        .mockRejectedValue(new Error('Database connection failed'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/true-pay/contracts/contract-123/modifiers/distinct-values')
        .query({ field: 'modifier_code', size: '100' })
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(500)
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('GET /true-pay/contracts/:contractId/provisions/distinct-values', () => {
    it('success: returns distinct field values', async () => {
      const distinctValuesResponse: CommonDomain.DistinctFieldValuesResponse = {
        values: ['provision-1', 'provision-2']
      }

      testEnvironment.spies.contractsController
        .spyFor('getContractProvisionsDistinctFieldValues')
        .mockResolvedValue(distinctValuesResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/true-pay/contracts/contract-123/provisions/distinct-values')
        .query({ field: 'description', size: '100' })
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(distinctValuesResponse)
      expect(
        testEnvironment.spies.contractsController.spyFor(
          'getContractProvisionsDistinctFieldValues'
        )
      ).toHaveBeenCalled()
    })

    it('success: returns empty array when NotFoundError is thrown', async () => {
      testEnvironment.spies.contractsController
        .spyFor('getContractProvisionsDistinctFieldValues')
        .mockRejectedValue(new NotFoundError('Contract not found'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/true-pay/contracts/contract-123/provisions/distinct-values')
        .query({ field: 'description', size: '100' })
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual({ values: [] })
    })

    it('error: returns 500 on non-NotFoundError errors', async () => {
      testEnvironment.spies.contractsController
        .spyFor('getContractProvisionsDistinctFieldValues')
        .mockRejectedValue(new Error('Database connection failed'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/true-pay/contracts/contract-123/provisions/distinct-values')
        .query({ field: 'description', size: '100' })
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(500)
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('GET /true-pay/contracts/:contractId/charges/distinct-values', () => {
    it('success: returns distinct field values', async () => {
      const distinctValuesResponse: CommonDomain.DistinctFieldValuesResponse = {
        values: ['charge-1', 'charge-2', 'charge-3']
      }

      testEnvironment.spies.contractsController
        .spyFor('getContractStandardChargesDistinctFieldValues')
        .mockResolvedValue(distinctValuesResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/true-pay/contracts/contract-123/charges/distinct-values')
        .query({ field: 'code', size: '100' })
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(distinctValuesResponse)
      expect(
        testEnvironment.spies.contractsController.spyFor(
          'getContractStandardChargesDistinctFieldValues'
        )
      ).toHaveBeenCalled()
    })

    it('success: returns empty array when NotFoundError is thrown', async () => {
      testEnvironment.spies.contractsController
        .spyFor('getContractStandardChargesDistinctFieldValues')
        .mockRejectedValue(new NotFoundError('Contract not found'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/true-pay/contracts/contract-123/charges/distinct-values')
        .query({ field: 'code', size: '100' })
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual({ values: [] })
    })

    it('error: returns 500 on non-NotFoundError errors', async () => {
      testEnvironment.spies.contractsController
        .spyFor('getContractStandardChargesDistinctFieldValues')
        .mockRejectedValue(new Error('Database connection failed'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/true-pay/contracts/contract-123/charges/distinct-values')
        .query({ field: 'code', size: '100' })
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(500)
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('GET /true-pay/charges/distinct-values', () => {
    it('success: returns distinct field values for all charges', async () => {
      const distinctValuesResponse: CommonDomain.DistinctFieldValuesResponse = {
        values: ['charge-1', 'charge-2', 'charge-3']
      }

      testEnvironment.spies.contractsController
        .spyFor('getContractStandardChargesDistinctFieldValues')
        .mockResolvedValue(distinctValuesResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/true-pay/charges/distinct-values')
        .query({ field: 'code', size: '100' })
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(distinctValuesResponse)
      expect(
        testEnvironment.spies.contractsController.spyFor(
          'getContractStandardChargesDistinctFieldValues'
        )
      ).toHaveBeenCalledWith(null, expect.anything(), expect.anything())
    })

    it('success: returns empty array when NotFoundError is thrown', async () => {
      testEnvironment.spies.contractsController
        .spyFor('getContractStandardChargesDistinctFieldValues')
        .mockRejectedValue(new NotFoundError('Index not found'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/true-pay/charges/distinct-values')
        .query({ field: 'code', size: '100' })
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual({ values: [] })
    })

    it('error: returns 500 on non-NotFoundError errors', async () => {
      testEnvironment.spies.contractsController
        .spyFor('getContractStandardChargesDistinctFieldValues')
        .mockRejectedValue(new Error('Database connection failed'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/true-pay/charges/distinct-values')
        .query({ field: 'code', size: '100' })
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(500)
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })
})
