import request from 'supertest'
import { createFixture } from '@/library-common-resources/testing/utils'
import type { PaginationOutputMetadata } from '@/library-common-resources/validators/domains/Common/entities/listParams/pagination'
import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('true-pay routes', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  const requestHeaders = {
    'x-request-id': 'test-req-id',
    'x-user-id': 'test@example.com'
  }

  const buildApp = () => TestUtils.createTestApp(testEnvironment).expressApp

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  const offsetPagination: PaginationOutputMetadata = {
    type: 'offset',
    page: 1,
    size: 25,
    total: 2,
    totalPages: 1,
    hasMore: false
  }

  describe('GET /true-pay/contracts', () => {
    it('success: returns contracts list with pagination metadata', async () => {
      const response: ContractDomain.ContractsGetResponse = {
        data: [
          createFixture(ContractDomain.validators.ContractSchema),
          createFixture(ContractDomain.validators.ContractSchema)
        ],
        metadata: {
          pagination: offsetPagination,
          sort: [['contract_name', 'asc']],
          filter: [],
          filterOr: []
        }
      }

      testEnvironment.spies.contractsController
        .spyFor('getContracts')
        .mockResolvedValue(response)

      const app = buildApp()
      const res = await request(app)
        .get('/true-pay/contracts')
        .query({
          type: 'offset',
          page: 1,
          size: 25,
          'sort[0]': 'contract_name:asc'
        })
        .set(requestHeaders)

      expect(res.status).toBe(200)
      expect(res.body.data).toEqual(response.data)
      expect(res.body.metadata.pagination).toEqual(offsetPagination)
      expect(
        testEnvironment.spies.contractsController.spyFor('getContracts')
      ).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'offset', page: 1, size: 25 }),
        expect.any(Object)
      )
    })

    it('error: rejects invalid sort field values', async () => {
      const app = buildApp()
      const res = await request(app)
        .get('/true-pay/contracts')
        .query({
          type: 'offset',
          page: 1,
          size: 25,
          'sort[0]': 'not_a_valid_sort_field:asc'
        })
        .set(requestHeaders)

      expect(res.status).toBe(400)
      expect(
        testEnvironment.spies.contractsController.spyFor('getContracts')
      ).not.toHaveBeenCalled()
    })
  })

  describe('GET /true-pay/contracts/:contractId', () => {
    it('success: returns one contract details', async () => {
      const response = createFixture(
        ContractDomain.validators.ContractDetailsGetResponseSchema
      )

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(response)

      const app = buildApp()
      const res = await request(app)
        .get('/true-pay/contracts/contract-123')
        .set(requestHeaders)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(response)
      expect(
        testEnvironment.spies.contractsController.spyFor('getOneContract')
      ).toHaveBeenCalledWith({ contractId: 'contract-123' }, expect.any(Object))
    })

    it('error: returns 404 when contract is not found', async () => {
      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(null)

      const app = buildApp()
      const res = await request(app)
        .get('/true-pay/contracts/contract-123')
        .set(requestHeaders)

      expect(res.status).toBe(404)
      expect(res.body.error).toContain('Contract not found')
    })

    it('error: returns 500 on controller error', async () => {
      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockRejectedValue(new Error('Unexpected failure'))

      const app = buildApp()
      const res = await request(app)
        .get('/true-pay/contracts/contract-123')
        .set(requestHeaders)

      expect(res.status).toBe(500)
      expect(res.body).toMatchObject({
        error: expect.any(String),
        type: expect.any(String)
      })
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('GET /true-pay/contracts/:contractId/modifiers', () => {
    it('success: returns modifiers list with pagination metadata', async () => {
      const response: ContractDomain.ContractModifiersGetResponse = {
        data: [
          createFixture(ContractDomain.validators.ContractModifierSchema),
          createFixture(ContractDomain.validators.ContractModifierSchema)
        ],
        metadata: {
          pagination: offsetPagination,
          sort: [['modifier_description', 'asc']],
          filter: [],
          filterOr: []
        }
      }

      testEnvironment.spies.contractsController
        .spyFor('getContractModifiers')
        .mockResolvedValue(response)

      const app = buildApp()
      const res = await request(app)
        .get('/true-pay/contracts/contract-123/modifiers')
        .query({
          type: 'offset',
          page: 1,
          size: 25,
          'sort[0]': 'modifier_description:asc'
        })
        .set(requestHeaders)

      expect(res.status).toBe(200)
      expect(res.body.data).toEqual(response.data)
      expect(res.body.metadata.pagination).toEqual(offsetPagination)
      expect(
        testEnvironment.spies.contractsController.spyFor('getContractModifiers')
      ).toHaveBeenCalledWith(
        { contractId: 'contract-123' },
        expect.objectContaining({ type: 'offset', page: 1, size: 25 }),
        expect.any(Object)
      )
    })

    it('success: accepts distinctFields and returns distinctData metadata', async () => {
      const response: ContractDomain.ContractModifiersGetResponse = {
        data: [],
        distinctData: [
          { modifier_description: 'Anesthesia modifier' },
          { modifier_description: 'Surgical assistant modifier' }
        ],
        metadata: {
          pagination: offsetPagination,
          sort: [['modifier_description', 'asc']],
          filter: [],
          filterOr: []
        }
      }

      testEnvironment.spies.contractsController
        .spyFor('getContractModifiers')
        .mockResolvedValue(response)

      const app = buildApp()
      const res = await request(app)
        .get('/true-pay/contracts/contract-123/modifiers')
        .query({
          type: 'offset',
          page: 1,
          size: 25,
          distinctFields: 'modifier_description',
          'sort[0]': 'modifier_description:asc'
        })
        .set(requestHeaders)

      expect(res.status).toBe(200)
      expect(res.body.distinctData).toEqual(response.distinctData)
      expect(res.body.metadata.pagination).toEqual(offsetPagination)
      expect(
        testEnvironment.spies.contractsController.spyFor('getContractModifiers')
      ).toHaveBeenCalledWith(
        { contractId: 'contract-123' },
        expect.objectContaining({ distinctFields: ['modifier_description'] }),
        expect.any(Object)
      )
    })

    it('error: rejects invalid distinctFields values', async () => {
      const app = buildApp()
      const res = await request(app)
        .get('/true-pay/contracts/contract-123/modifiers')
        .query({
          type: 'offset',
          page: 1,
          size: 25,
          distinctFields: 'nonexistent_field'
        })
        .set(requestHeaders)

      expect(res.status).toBe(400)
      expect(
        testEnvironment.spies.contractsController.spyFor('getContractModifiers')
      ).not.toHaveBeenCalled()
    })
  })

  describe('GET /true-pay/contracts/:contractId/charges', () => {
    it('success: returns charges list with pagination metadata', async () => {
      const response: ContractDomain.ContractStandardChargesGetResponse = {
        data: [
          createFixture(ContractDomain.validators.ContractStandardChargeSchema),
          createFixture(ContractDomain.validators.ContractStandardChargeSchema)
        ],
        metadata: {
          pagination: offsetPagination,
          sort: [['description', 'asc']],
          filter: [],
          filterOr: []
        }
      }

      testEnvironment.spies.contractsController
        .spyFor('getContractStandardCharges')
        .mockResolvedValue(response)

      const app = buildApp()
      const res = await request(app)
        .get('/true-pay/contracts/contract-123/charges')
        .query({
          type: 'offset',
          page: 1,
          size: 25,
          'sort[0]': 'description:asc'
        })
        .set(requestHeaders)

      expect(res.status).toBe(200)
      expect(res.body.data).toEqual(response.data)
      expect(res.body.metadata.pagination).toEqual(offsetPagination)
      expect(
        testEnvironment.spies.contractsController.spyFor(
          'getContractStandardCharges'
        )
      ).toHaveBeenCalledWith(
        { contractId: 'contract-123' },
        expect.objectContaining({ type: 'offset', page: 1, size: 25 }),
        expect.any(Object)
      )
    })

    it('success: parses 22+ filter entries as an array (qs arrayLimit regression)', async () => {
      const response: ContractDomain.ContractStandardChargesGetResponse = {
        data: [],
        metadata: {
          pagination: offsetPagination,
          sort: [],
          filter: [],
          filterOr: []
        }
      }

      testEnvironment.spies.contractsController
        .spyFor('getContractStandardCharges')
        .mockResolvedValue(response)

      // 22 entries is one past qs's default arrayLimit of 20 (max index 20).
      // Without raising the limit, Express collapses `filter` into an
      // index-keyed object that fails the `string | array` schema and 400s —
      // the exact bug this guards against. Range filters emit two entries each,
      // so real grids cross this with ~11 range filters applied.
      const FILTER_COUNT = 22
      const filterParams = Array.from(
        { length: FILTER_COUNT },
        (_, i) => `filter[${i}]=code:eq:v${i}`
      )
      const queryString = [
        'type=offset',
        'page=1',
        'size=25',
        ...filterParams
      ].join('&')

      const app = buildApp()
      const res = await request(app)
        .get(`/true-pay/contracts/contract-123/charges?${queryString}`)
        .set(requestHeaders)

      expect(res.status).toBe(200)

      const spy = testEnvironment.spies.contractsController.spyFor(
        'getContractStandardCharges'
      )
      expect(spy).toHaveBeenCalledTimes(1)
      const passedQuery = spy.mock.calls[0][1] as { filter?: unknown[] }
      expect(Array.isArray(passedQuery.filter)).toBe(true)
      expect(passedQuery.filter).toHaveLength(FILTER_COUNT)
    })

    it('success: accepts distinctFields and returns distinctData metadata', async () => {
      const response: ContractDomain.ContractStandardChargesGetResponse = {
        data: [],
        distinctData: [{ payer_name: 'Aetna' }, { payer_name: 'Blue Shield' }],
        metadata: {
          pagination: offsetPagination,
          sort: [['payer_name', 'asc']],
          filter: [],
          filterOr: []
        }
      }

      testEnvironment.spies.contractsController
        .spyFor('getContractStandardCharges')
        .mockResolvedValue(response)

      const app = buildApp()
      const res = await request(app)
        .get('/true-pay/contracts/contract-123/charges')
        .query({
          type: 'offset',
          page: 1,
          size: 25,
          distinctFields: 'payer_name',
          'sort[0]': 'payer_name:asc'
        })
        .set(requestHeaders)

      expect(res.status).toBe(200)
      expect(res.body.distinctData).toEqual(response.distinctData)
      expect(res.body.metadata.pagination).toEqual(offsetPagination)
      expect(
        testEnvironment.spies.contractsController.spyFor(
          'getContractStandardCharges'
        )
      ).toHaveBeenCalledWith(
        { contractId: 'contract-123' },
        expect.objectContaining({ distinctFields: ['payer_name'] }),
        expect.any(Object)
      )
    })

    it('error: rejects invalid distinctFields values', async () => {
      const app = buildApp()
      const res = await request(app)
        .get('/true-pay/contracts/contract-123/charges')
        .query({
          type: 'offset',
          page: 1,
          size: 25,
          distinctFields: 'invalid_distinct_field'
        })
        .set(requestHeaders)

      expect(res.status).toBe(400)
      expect(
        testEnvironment.spies.contractsController.spyFor(
          'getContractStandardCharges'
        )
      ).not.toHaveBeenCalled()
    })
  })

  describe('GET /true-pay/contracts/:contractId/provisions', () => {
    it('success: returns provisions list with pagination metadata', async () => {
      const response: ContractDomain.ContractProvisionsGetResponse = {
        data: [
          createFixture(ContractDomain.validators.ContractProvisionSchema),
          createFixture(ContractDomain.validators.ContractProvisionSchema)
        ],
        metadata: {
          pagination: offsetPagination,
          sort: [['description', 'asc']],
          filter: [],
          filterOr: []
        }
      }

      testEnvironment.spies.contractsController
        .spyFor('getContractProvisions')
        .mockResolvedValue(response)

      const app = buildApp()
      const res = await request(app)
        .get('/true-pay/contracts/contract-123/provisions')
        .query({
          type: 'offset',
          page: 1,
          size: 25,
          'sort[0]': 'description:asc'
        })
        .set(requestHeaders)

      expect(res.status).toBe(200)
      expect(res.body.data).toEqual(response.data)
      expect(res.body.metadata.pagination).toEqual(offsetPagination)
      expect(
        testEnvironment.spies.contractsController.spyFor(
          'getContractProvisions'
        )
      ).toHaveBeenCalledWith(
        { contractId: 'contract-123' },
        expect.objectContaining({ type: 'offset', page: 1, size: 25 }),
        expect.any(Object)
      )
    })

    it('success: accepts distinctFields and returns distinctData metadata', async () => {
      const response: ContractDomain.ContractProvisionsGetResponse = {
        data: [],
        distinctData: [
          { description: 'Copay waiver' },
          { description: 'Telehealth carveout' }
        ],
        metadata: {
          pagination: offsetPagination,
          sort: [['description', 'asc']],
          filter: [],
          filterOr: []
        }
      }

      testEnvironment.spies.contractsController
        .spyFor('getContractProvisions')
        .mockResolvedValue(response)

      const app = buildApp()
      const res = await request(app)
        .get('/true-pay/contracts/contract-123/provisions')
        .query({
          type: 'offset',
          page: 1,
          size: 25,
          distinctFields: 'description',
          'sort[0]': 'description:asc'
        })
        .set(requestHeaders)

      expect(res.status).toBe(200)
      expect(res.body.distinctData).toEqual(response.distinctData)
      expect(res.body.metadata.pagination).toEqual(offsetPagination)
      expect(
        testEnvironment.spies.contractsController.spyFor(
          'getContractProvisions'
        )
      ).toHaveBeenCalledWith(
        { contractId: 'contract-123' },
        expect.objectContaining({ distinctFields: ['description'] }),
        expect.any(Object)
      )
    })

    it('error: rejects invalid distinctFields values', async () => {
      const app = buildApp()
      const res = await request(app)
        .get('/true-pay/contracts/contract-123/provisions')
        .query({
          type: 'offset',
          page: 1,
          size: 25,
          distinctFields: 'bad_field'
        })
        .set(requestHeaders)

      expect(res.status).toBe(400)
      expect(
        testEnvironment.spies.contractsController.spyFor(
          'getContractProvisions'
        )
      ).not.toHaveBeenCalled()
    })
  })

  describe('POST /true-pay/modifiers', () => {
    it('success: creates a modifier', async () => {
      const body = createFixture(
        ContractDomain.validators.ContractModifierPostRequestSchema
      )
      const response = createFixture(
        ContractDomain.validators.ContractModifierSchema
      )

      testEnvironment.spies.contractsController
        .spyFor('createModifier')
        .mockResolvedValue(response)

      const app = buildApp()
      const res = await request(app)
        .post('/true-pay/modifiers')
        .set(requestHeaders)
        .send(body)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(response)
      expect(
        testEnvironment.spies.contractsController.spyFor('createModifier')
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          contract_id: body.contract_id,
          modifier_code: body.modifier_code,
          modifier_description: body.modifier_description,
          payer_id: body.payer_id,
          plan_type: body.plan_type
        }),
        expect.any(Object)
      )
    })

    it('error: rejects invalid request body', async () => {
      const app = buildApp()
      const res = await request(app)
        .post('/true-pay/modifiers')
        .set(requestHeaders)
        .send({})

      expect(res.status).toBe(400)
      expect(
        testEnvironment.spies.contractsController.spyFor('createModifier')
      ).not.toHaveBeenCalled()
    })

    it('error: returns 500 on controller error', async () => {
      const body = createFixture(
        ContractDomain.validators.ContractModifierPostRequestSchema
      )

      testEnvironment.spies.contractsController
        .spyFor('createModifier')
        .mockRejectedValue(new Error('Failed to create modifier'))

      const app = buildApp()
      const res = await request(app)
        .post('/true-pay/modifiers')
        .set(requestHeaders)
        .send(body)

      expect(res.status).toBe(500)
      expect(res.body).toMatchObject({
        error: expect.any(String),
        type: expect.any(String)
      })
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('PUT /true-pay/modifiers/:modifierId', () => {
    it('success: updates a modifier', async () => {
      const body = createFixture(
        ContractDomain.validators.ContractModifierPutRequestSchema
      )
      const response = createFixture(
        ContractDomain.validators.ContractModifierSchema
      )

      testEnvironment.spies.contractsController
        .spyFor('updateModifier')
        .mockResolvedValue(response)

      const app = buildApp()
      const res = await request(app)
        .put('/true-pay/modifiers/modifier-123')
        .set(requestHeaders)
        .send(body)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(response)
      expect(
        testEnvironment.spies.contractsController.spyFor('updateModifier')
      ).toHaveBeenCalledWith(
        'modifier-123',
        expect.any(Object),
        expect.any(Object)
      )
    })

    it('error: rejects invalid request body', async () => {
      const app = buildApp()
      const res = await request(app)
        .put('/true-pay/modifiers/modifier-123')
        .set(requestHeaders)
        .send({ plan_type: 'INVALID_PLAN_TYPE' })

      expect(res.status).toBe(400)
      expect(
        testEnvironment.spies.contractsController.spyFor('updateModifier')
      ).not.toHaveBeenCalled()
    })

    it('error: returns 500 on controller error', async () => {
      const body = createFixture(
        ContractDomain.validators.ContractModifierPutRequestSchema
      )

      testEnvironment.spies.contractsController
        .spyFor('updateModifier')
        .mockRejectedValue(new Error('Failed to update modifier'))

      const app = buildApp()
      const res = await request(app)
        .put('/true-pay/modifiers/modifier-123')
        .set(requestHeaders)
        .send(body)

      expect(res.status).toBe(500)
      expect(res.body).toMatchObject({
        error: expect.any(String),
        type: expect.any(String)
      })
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('POST /true-pay/provisions', () => {
    it('success: creates a provision', async () => {
      const body = createFixture(
        ContractDomain.validators.ContractProvisionPostRequestSchema
      )
      const response = createFixture(
        ContractDomain.validators.ContractProvisionSchema
      )

      testEnvironment.spies.contractsController
        .spyFor('createProvision')
        .mockResolvedValue(response)

      const app = buildApp()
      const res = await request(app)
        .post('/true-pay/provisions')
        .set(requestHeaders)
        .send(body)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(response)
      expect(
        testEnvironment.spies.contractsController.spyFor('createProvision')
      ).toHaveBeenCalledWith(expect.objectContaining(body), expect.any(Object))
    })

    it('error: rejects invalid request body', async () => {
      const app = buildApp()
      const res = await request(app)
        .post('/true-pay/provisions')
        .set(requestHeaders)
        .send({})

      expect(res.status).toBe(400)
      expect(
        testEnvironment.spies.contractsController.spyFor('createProvision')
      ).not.toHaveBeenCalled()
    })

    it('error: returns 500 on controller error', async () => {
      const body = createFixture(
        ContractDomain.validators.ContractProvisionPostRequestSchema
      )

      testEnvironment.spies.contractsController
        .spyFor('createProvision')
        .mockRejectedValue(new Error('Failed to create provision'))

      const app = buildApp()
      const res = await request(app)
        .post('/true-pay/provisions')
        .set(requestHeaders)
        .send(body)

      expect(res.status).toBe(500)
      expect(res.body).toMatchObject({
        error: expect.any(String),
        type: expect.any(String)
      })
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('PUT /true-pay/provisions/:provisionId', () => {
    it('success: updates a provision', async () => {
      const body = createFixture(
        ContractDomain.validators.ContractProvisionPutRequestSchema
      )
      const response = createFixture(
        ContractDomain.validators.ContractProvisionSchema
      )

      testEnvironment.spies.contractsController
        .spyFor('updateProvision')
        .mockResolvedValue(response)

      const app = buildApp()
      const res = await request(app)
        .put('/true-pay/provisions/provision-123')
        .set(requestHeaders)
        .send(body)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(response)
      expect(
        testEnvironment.spies.contractsController.spyFor('updateProvision')
      ).toHaveBeenCalledWith(
        'provision-123',
        expect.any(Object),
        expect.any(Object)
      )
    })

    it('error: rejects invalid request body', async () => {
      const app = buildApp()
      const res = await request(app)
        .put('/true-pay/provisions/provision-123')
        .set(requestHeaders)
        .send({ plan_type: 'INVALID_PLAN_TYPE' })

      expect(res.status).toBe(400)
      expect(
        testEnvironment.spies.contractsController.spyFor('updateProvision')
      ).not.toHaveBeenCalled()
    })

    it('error: returns 500 on controller error', async () => {
      const body = createFixture(
        ContractDomain.validators.ContractProvisionPutRequestSchema
      )

      testEnvironment.spies.contractsController
        .spyFor('updateProvision')
        .mockRejectedValue(new Error('Failed to update provision'))

      const app = buildApp()
      const res = await request(app)
        .put('/true-pay/provisions/provision-123')
        .set(requestHeaders)
        .send(body)

      expect(res.status).toBe(500)
      expect(res.body).toMatchObject({
        error: expect.any(String),
        type: expect.any(String)
      })
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })
})
