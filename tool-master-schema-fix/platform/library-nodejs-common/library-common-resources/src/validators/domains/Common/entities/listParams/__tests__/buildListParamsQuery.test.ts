import { describe, expect, it } from 'vitest'
import type { BuildListParamsQueryConfig } from '../results'
import {
  buildListParamsDateRangeValues,
  buildListParamsQuery
} from '../results'

describe('buildListParamsDateRangeValues', () => {
  it('serializes an inclusive date range using an exclusive end date transformer', () => {
    const startDate = {
      toString: () => '2026-05-01'
    }
    const endDate = {
      toString: () => '2026-05-14'
    }

    const result = buildListParamsDateRangeValues({
      startDate,
      endDate,
      toExclusiveEndDate: () => ({
        toString: () => '2026-05-15'
      })
    })

    expect(result).toEqual(['gte:2026-05-01', 'lt:2026-05-15'])
  })

  it('returns undefined when the range is incomplete', () => {
    const result = buildListParamsDateRangeValues({
      startDate: {
        toString: () => '2026-05-01'
      }
    })

    expect(result).toBeUndefined()
  })
})

describe('buildListParamsQuery', () => {
  describe('organization scope', () => {
    const baseConfig: BuildListParamsQueryConfig = {
      startRow: 0,
      pageSize: 25,
      selectedFilters: {},
      fieldMapping: {
        columnIdToField: {},
        fieldToColumnId: {}
      }
    }

    it('serializes the organization ids as a single comma-joined param', () => {
      const params = buildListParamsQuery({
        ...baseConfig,
        organizationIds: ['org-1', 'org-2']
      })

      expect(params.get('organizationIds')).toBe('org-1,org-2')
      // A single param keeps the URL compact (no repeated keys).
      expect(params.getAll('organizationIds')).toEqual(['org-1,org-2'])
    })

    it('omits organizationIds when the selection is absent or empty', () => {
      expect(buildListParamsQuery(baseConfig).get('organizationIds')).toBeNull()
      expect(
        buildListParamsQuery({
          ...baseConfig,
          organizationIds: []
        }).get('organizationIds')
      ).toBeNull()
    })
  })

  describe('debug flag', () => {
    const baseConfig: BuildListParamsQueryConfig = {
      startRow: 0,
      pageSize: 25,
      selectedFilters: {},
      fieldMapping: {
        columnIdToField: {},
        fieldToColumnId: {}
      }
    }

    it('appends debug=true when debug is set', () => {
      expect(
        buildListParamsQuery({ ...baseConfig, debug: true }).get('debug')
      ).toBe('true')
    })

    it('omits debug when unset or false', () => {
      expect(buildListParamsQuery(baseConfig).get('debug')).toBeNull()
      expect(
        buildListParamsQuery({ ...baseConfig, debug: false }).get('debug')
      ).toBeNull()
    })
  })

  describe('range filter conversion', () => {
    const baseConfig: BuildListParamsQueryConfig = {
      startRow: 0,
      pageSize: 50,
      selectedFilters: {},
      fieldMapping: {
        columnIdToField: {
          standardChargePercentage: 'standard_charge_percentage'
        },
        fieldToColumnId: {
          standard_charge_percentage: 'standardChargePercentage'
        }
      }
    }

    it('should convert closed range to gte and lte operators', () => {
      const config: BuildListParamsQueryConfig = {
        ...baseConfig,
        selectedFilters: {
          standardChargePercentage: ['10-20']
        }
      }

      const params = buildListParamsQuery(config)

      expect(params.get('filter[0]')).toBe('standard_charge_percentage:gte:10')
      expect(params.get('filter[1]')).toBe('standard_charge_percentage:lte:20')
    })

    it('should convert open-ended range to gt operator only', () => {
      const config: BuildListParamsQueryConfig = {
        ...baseConfig,
        selectedFilters: {
          standardChargePercentage: ['100-']
        }
      }

      const params = buildListParamsQuery(config)

      // Should use 'gt' (greater than) for open-ended ranges, not 'gte'
      expect(params.get('filter[0]')).toBe('standard_charge_percentage:gt:100')
      expect(params.get('filter[1]')).toBeNull() // No second filter
    })

    it('should handle multiple closed ranges', () => {
      const config: BuildListParamsQueryConfig = {
        ...baseConfig,
        selectedFilters: {
          standardChargePercentage: ['0-20']
        }
      }

      const params = buildListParamsQuery(config)

      expect(params.get('filter[0]')).toBe('standard_charge_percentage:gte:0')
      expect(params.get('filter[1]')).toBe('standard_charge_percentage:lte:20')
    })

    it('should handle range at 100%', () => {
      const config: BuildListParamsQueryConfig = {
        ...baseConfig,
        selectedFilters: {
          standardChargePercentage: ['80-100']
        }
      }

      const params = buildListParamsQuery(config)

      expect(params.get('filter[0]')).toBe('standard_charge_percentage:gte:80')
      expect(params.get('filter[1]')).toBe('standard_charge_percentage:lte:100')
    })

    it('should handle single numeric value as eq operator', () => {
      const config: BuildListParamsQueryConfig = {
        ...baseConfig,
        selectedFilters: {
          standardChargePercentage: ['50']
        }
      }

      const params = buildListParamsQuery(config)

      expect(params.get('filter[0]')).toBe('standard_charge_percentage:eq:50')
      expect(params.get('filter[1]')).toBeNull()
    })

    it('should handle explicit operator values', () => {
      const config: BuildListParamsQueryConfig = {
        ...baseConfig,
        selectedFilters: {
          standardChargePercentage: ['gte:50', 'lte:100']
        }
      }

      const params = buildListParamsQuery(config)

      expect(params.get('filter[0]')).toBe('standard_charge_percentage:gte:50')
      expect(params.get('filter[1]')).toBe('standard_charge_percentage:lte:100')
    })

    it('should combine range filter with other filters', () => {
      const config: BuildListParamsQueryConfig = {
        ...baseConfig,
        fieldMapping: {
          columnIdToField: {
            standardChargePercentage: 'standard_charge_percentage',
            status: 'status'
          },
          fieldToColumnId: {
            standard_charge_percentage: 'standardChargePercentage',
            status: 'status'
          }
        },
        selectedFilters: {
          standardChargePercentage: ['100-'],
          status: ['active']
        }
      }

      const params = buildListParamsQuery(config)

      // Range filter (gt operator for open-ended)
      expect(params.get('filter[0]')).toBe('standard_charge_percentage:gt:100')

      // Status filter
      expect(params.get('filter[1]')).toBe('status:eq:active')
    })
  })

  describe('pagination', () => {
    it('should calculate correct page from startRow', () => {
      const config: BuildListParamsQueryConfig = {
        startRow: 50,
        pageSize: 50,
        selectedFilters: {},
        fieldMapping: {
          columnIdToField: {},
          fieldToColumnId: {}
        }
      }

      const params = buildListParamsQuery(config)

      expect(params.get('type')).toBe('offset')
      expect(params.get('size')).toBe('50')
      expect(params.get('page')).toBe('2') // Math.floor(50/50) + 1 = 2
    })
  })

  describe('search text', () => {
    it('should add global search with wildcard field selector', () => {
      const config: BuildListParamsQueryConfig = {
        startRow: 0,
        pageSize: 50,
        searchText: 'test search',
        selectedFilters: {},
        fieldMapping: {
          columnIdToField: {},
          fieldToColumnId: {}
        }
      }

      const params = buildListParamsQuery(config)

      expect(params.get('filter[0]')).toBe('_any:contains:test search')
    })

    it('should trim search text before adding', () => {
      const config: BuildListParamsQueryConfig = {
        startRow: 0,
        pageSize: 50,
        searchText: '  test search  ',
        selectedFilters: {},
        fieldMapping: {
          columnIdToField: {},
          fieldToColumnId: {}
        }
      }

      const params = buildListParamsQuery(config)

      expect(params.get('filter[0]')).toBe('_any:contains:test search')
    })

    it('should not add empty search text', () => {
      const config: BuildListParamsQueryConfig = {
        startRow: 0,
        pageSize: 50,
        searchText: '   ',
        selectedFilters: {},
        fieldMapping: {
          columnIdToField: {},
          fieldToColumnId: {}
        }
      }

      const params = buildListParamsQuery(config)

      expect(params.get('filter[0]')).toBeNull()
    })
  })

  describe('sort', () => {
    it('should add sort parameter', () => {
      const config: BuildListParamsQueryConfig = {
        startRow: 0,
        pageSize: 50,
        selectedFilters: {},
        sortModel: {
          colId: 'name',
          sort: 'asc'
        },
        fieldMapping: {
          columnIdToField: {
            name: 'name.keyword'
          },
          fieldToColumnId: {
            'name.keyword': 'name'
          }
        }
      }

      const params = buildListParamsQuery(config)

      expect(params.get('sort[0]')).toBe('name.keyword:asc')
    })

    it('should warn and not add sort parameter if no mapping exists', () => {
      const config: BuildListParamsQueryConfig = {
        startRow: 0,
        pageSize: 50,
        selectedFilters: {},
        sortModel: {
          colId: 'unmapped_field',
          sort: 'desc'
        },
        fieldMapping: {
          columnIdToField: {},
          fieldToColumnId: {}
        }
      }

      const params = buildListParamsQuery(config)

      // Should not add sort parameter when mapping is missing
      expect(params.get('sort[0]')).toBeNull()
    })
  })

  describe('distinct mode support', () => {
    it('should append distinctFields as a comma-separated list', () => {
      const config: BuildListParamsQueryConfig = {
        startRow: 0,
        pageSize: 100,
        selectedFilters: {},
        distinctFields: ['payer_name', 'code'],
        fieldMapping: {
          columnIdToField: {},
          fieldToColumnId: {}
        }
      }

      const params = buildListParamsQuery(config)

      expect(params.get('distinctFields')).toBe('payer_name,code')
    })

    it('should append advanced filters using backend field names', () => {
      const config: BuildListParamsQueryConfig = {
        startRow: 0,
        pageSize: 100,
        selectedFilters: {},
        advancedFilters: [
          {
            field: 'payer_name',
            operator: 'contains',
            value: 'Aetna'
          }
        ],
        fieldMapping: {
          columnIdToField: {},
          fieldToColumnId: {}
        }
      }

      const params = buildListParamsQuery(config)

      expect(params.get('filter[0]')).toBe('payer_name:contains:Aetna')
    })

    it('should append filter groups using indexed group and alternative params', () => {
      const config: BuildListParamsQueryConfig = {
        startRow: 0,
        pageSize: 100,
        selectedFilters: {},
        filterGroups: [
          [
            [
              {
                field: 'potential_amount',
                operator: 'gte',
                value: '0'
              },
              {
                field: 'potential_amount',
                operator: 'lt',
                value: '100'
              }
            ],
            [
              {
                field: 'potential_amount',
                operator: 'gt',
                value: '1000'
              }
            ]
          ]
        ],
        fieldMapping: {
          columnIdToField: {},
          fieldToColumnId: {}
        }
      }

      const params = buildListParamsQuery(config)

      expect(params.get('filterGroups[0][0][0]')).toBe('potential_amount:gte:0')
      expect(params.get('filterGroups[0][0][1]')).toBe(
        'potential_amount:lt:100'
      )
      expect(params.get('filterGroups[0][1][0]')).toBe(
        'potential_amount:gt:1000'
      )
    })
  })

  describe('multiple values with commas', () => {
    it('should URL-encode values containing commas when using includes operator', () => {
      const config: BuildListParamsQueryConfig = {
        startRow: 0,
        pageSize: 50,
        selectedFilters: {
          description: [
            'ILR Eval/ Prog., Office, Global',
            'Ablate AV Node Function'
          ]
        },
        fieldMapping: {
          columnIdToField: {
            description: 'description'
          },
          fieldToColumnId: {
            description: 'description'
          }
        }
      }

      const params = buildListParamsQuery(config)

      // Values should be URL-encoded before joining with comma
      // This prevents commas within values from being treated as delimiters
      const filterValue = params.get('filter[0]')
      expect(filterValue).toBe(
        'description:includes:ILR%20Eval%2F%20Prog.%2C%20Office%2C%20Global,Ablate%20AV%20Node%20Function'
      )
    })

    it('should handle single value with comma using eq operator (no encoding needed)', () => {
      const config: BuildListParamsQueryConfig = {
        startRow: 0,
        pageSize: 50,
        selectedFilters: {
          description: ['ILR Eval/ Prog., Office, Global']
        },
        fieldMapping: {
          columnIdToField: {
            description: 'description'
          },
          fieldToColumnId: {
            description: 'description'
          }
        }
      }

      const params = buildListParamsQuery(config)

      // Single value uses eq operator, no special encoding needed
      expect(params.get('filter[0]')).toBe(
        'description:eq:ILR Eval/ Prog., Office, Global'
      )
    })
  })

  describe('typed/scoped global search', () => {
    const baseConfig: BuildListParamsQueryConfig = {
      startRow: 0,
      pageSize: 50,
      selectedFilters: {},
      fieldMapping: { columnIdToField: {}, fieldToColumnId: {} }
    }

    it('emits a plain wildcard contains filter when there are no extra alternatives', () => {
      const params = buildListParamsQuery({
        ...baseConfig,
        searchText: 'risk',
        searchExtraAlternatives: []
      })

      expect(params.get('filter[0]')).toBe('_any:contains:risk')
      expect(params.has('filterGroups[0][0][0]')).toBe(false)
    })

    it('emits an OR group of text + exact-number alternatives for a numeric term', () => {
      const params = buildListParamsQuery({
        ...baseConfig,
        searchText: '75',
        searchExtraAlternatives: [
          [{ field: 'payment.billed_amount', operator: 'eq', value: '75' }],
          [{ field: 'payment.paid_amount', operator: 'eq', value: '75' }]
        ]
      })

      // No standalone filter[0]; search is now a single OR group.
      expect(params.get('filter[0]')).toBeNull()
      expect(params.get('filterGroups[0][0][0]')).toBe('_any:contains:75')
      expect(params.get('filterGroups[0][1][0]')).toBe(
        'payment.billed_amount:eq:75'
      )
      expect(params.get('filterGroups[0][2][0]')).toBe(
        'payment.paid_amount:eq:75'
      )
    })

    it('emits a date-range alternative (gte AND lt) for a date term', () => {
      const params = buildListParamsQuery({
        ...baseConfig,
        searchText: '06/2026',
        searchExtraAlternatives: [
          [
            { field: 'dates.start', operator: 'gte', value: '2026-06-01' },
            { field: 'dates.start', operator: 'lt', value: '2026-07-01' }
          ]
        ]
      })

      expect(params.get('filterGroups[0][0][0]')).toBe('_any:contains:06/2026')
      expect(params.get('filterGroups[0][1][0]')).toBe(
        'dates.start:gte:2026-06-01'
      )
      expect(params.get('filterGroups[0][1][1]')).toBe(
        'dates.start:lt:2026-07-01'
      )
    })

    it('indexes the search group after caller-provided filterGroups', () => {
      const params = buildListParamsQuery({
        ...baseConfig,
        searchText: '75',
        searchExtraAlternatives: [
          [{ field: 'payment.billed_amount', operator: 'eq', value: '75' }]
        ],
        filterGroups: [
          [[{ field: 'payer.name', operator: 'eq', value: 'ABC' }]]
        ]
      })

      // Caller's group stays at index 0; the search group lands at index 1.
      expect(params.get('filterGroups[0][0][0]')).toBe('payer.name:eq:ABC')
      expect(params.get('filterGroups[1][0][0]')).toBe('_any:contains:75')
      expect(params.get('filterGroups[1][1][0]')).toBe(
        'payment.billed_amount:eq:75'
      )
    })
  })
})
