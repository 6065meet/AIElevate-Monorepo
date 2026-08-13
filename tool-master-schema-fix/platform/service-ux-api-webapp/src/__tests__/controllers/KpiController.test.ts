import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('KpiController', () => {
  let testEnvironment: ReturnType<typeof TestUtils.createTestEnvironment>

  beforeEach(() => {
    testEnvironment = TestUtils.createTestEnvironment()
    testEnvironment.mockClear()
    vi.clearAllMocks()
  })

  it('normalizes the denial-code date range to complete UTC days', async () => {
    const denialCodesSpy = testEnvironment.spies.kpiHelperService
      .spyFor('denialCodes')
      .mockResolvedValue({ chartData: { data: [] } })

    await testEnvironment.kpiController.getDenialCode({
      dateRange: { start: '2025-01-01', end: '2025-03-01' },
      organizationIds: ['org-1'],
      series: {},
      topN: 5
    })

    expect(denialCodesSpy).toHaveBeenCalledWith({
      dateRange: {
        start: '2025-01-01T00:00:00Z',
        end: '2025-03-01T23:59:59Z'
      },
      organizationIds: ['org-1'],
      series: {},
      topN: 5
    })
  })
})
