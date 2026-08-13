import {
  AggregationsSchema,
  BoolQuerySchema,
  ByDayAggSchema,
  ByPayerAggSchema,
  DayBucketSchema,
  type EsByDay,
  type EsByPayer,
  type EsSearchResponse,
  EsSearchResponseSchema,
  EsWithByDaySchema,
  EsWithByPayerSchema,
  HitsMetaSchema,
  MetricSchema,
  MultiMatchQuerySchema,
  PayerBucketSchema,
  SearchQuerySchema,
  ServicesAggSchema,
  ShardsSchema,
  WildcardQuerySchema
} from '../../schemas/elasticSearch'

describe('ElasticSearch Schema Validation', () => {
  describe('ShardsSchema', () => {
    it('should validate valid shards object', () => {
      const validShards = {
        total: 5,
        successful: 5,
        skipped: 0,
        failed: 0
      }

      const result = ShardsSchema.parse(validShards)
      expect(result).toEqual(validShards)
    })

    it('should reject missing required fields', () => {
      const invalidShards = {
        total: 5,
        successful: 5
        // missing skipped and failed
      }

      expect(() => ShardsSchema.parse(invalidShards)).toThrow()
    })

    it('should reject non-numeric values', () => {
      const invalidShards = {
        total: '5',
        successful: 5,
        skipped: 0,
        failed: 0
      }

      expect(() => ShardsSchema.parse(invalidShards)).toThrow()
    })
  })

  describe('HitsMetaSchema', () => {
    it('should validate valid hits metadata', () => {
      const validHits = {
        total: {
          value: 1000,
          relation: 'eq' as const
        },
        max_score: 1.5,
        hits: []
      }

      const result = HitsMetaSchema.parse(validHits)
      expect(result).toEqual(validHits)
    })

    it('should accept null max_score', () => {
      const validHits = {
        total: {
          value: 0,
          relation: 'eq' as const
        },
        max_score: null,
        hits: []
      }

      const result = HitsMetaSchema.parse(validHits)
      expect(result.max_score).toBeNull()
    })

    it('should default relation to "eq" if invalid', () => {
      const hitsWithInvalidRelation = {
        total: {
          value: 100,
          relation: 'invalid_relation'
        },
        max_score: 1.0,
        hits: []
      }

      const result = HitsMetaSchema.parse(hitsWithInvalidRelation)
      expect(result.total.relation).toBe('eq')
    })

    it('should accept "gte" relation', () => {
      const validHits = {
        total: {
          value: 10000,
          relation: 'gte' as const
        },
        max_score: 2.1,
        hits: []
      }

      const result = HitsMetaSchema.parse(validHits)
      expect(result.total.relation).toBe('gte')
    })
  })

  describe('MetricSchema', () => {
    it('should validate numeric value', () => {
      const validMetric = { value: 42.5 }

      const result = MetricSchema.parse(validMetric)
      expect(result.value).toBe(42.5)
    })

    it('should convert string numbers to numbers', () => {
      const metricWithStringValue = { value: '123.45' }

      const result = MetricSchema.parse(metricWithStringValue)
      expect(result.value).toBe(123.45)
    })

    it('should convert null to 0', () => {
      const metricWithNull = { value: null }

      const result = MetricSchema.parse(metricWithNull)
      expect(result.value).toBe(0)
    })

    it('should convert undefined to 0', () => {
      const metricWithUndefined = { value: undefined }

      const result = MetricSchema.parse(metricWithUndefined)
      expect(result.value).toBe(0)
    })

    it('should reject empty string', () => {
      const metricWithEmptyString = { value: '' }

      expect(() => MetricSchema.parse(metricWithEmptyString)).toThrow()
    })

    it('should reject whitespace-only string', () => {
      const metricWithWhitespace = { value: '   ' }

      expect(() => MetricSchema.parse(metricWithWhitespace)).toThrow()
    })
  })

  describe('ServicesAggSchema', () => {
    it('should validate valid services aggregation', () => {
      const validServicesAgg = {
        doc_count: 150,
        metric: { value: 1500.75 }
      }

      const result = ServicesAggSchema.parse(validServicesAgg)
      expect(result).toEqual(validServicesAgg)
    })

    it('should handle string metric values', () => {
      const servicesAggWithStringMetric = {
        doc_count: 100,
        metric: { value: '250.50' }
      }

      const result = ServicesAggSchema.parse(servicesAggWithStringMetric)
      expect(result.metric.value).toBe(250.5)
    })
  })

  describe('DayBucketSchema', () => {
    it('should validate complete day bucket', () => {
      const validDayBucket = {
        key_as_string: '2023-12-25T00:00:00Z',
        key: 1703462400000,
        doc_count: 75,
        services: {
          doc_count: 50,
          metric: { value: 500 }
        },
        metric: { value: 750 }
      }

      const result = DayBucketSchema.parse(validDayBucket)
      expect(result).toEqual(validDayBucket)
    })

    it('should validate day bucket without optional fields', () => {
      const minimalDayBucket = {
        key_as_string: '2023-12-26T00:00:00Z',
        doc_count: 25,
        metric: { value: 250 }
      }

      const result = DayBucketSchema.parse(minimalDayBucket)
      expect(result.key).toBeUndefined()
      expect(result.services).toBeUndefined()
      expect(result.metric.value).toBe(250)
    })

    it('should reject missing required fields', () => {
      const invalidDayBucket = {
        key_as_string: '2023-12-25T00:00:00Z',
        doc_count: 75
        // missing metric
      }

      expect(() => DayBucketSchema.parse(invalidDayBucket)).toThrow()
    })
  })

  describe('ByDayAggSchema', () => {
    it('should validate day aggregation with buckets', () => {
      const validByDayAgg = {
        buckets: [
          {
            key_as_string: '2023-12-25T00:00:00Z',
            key: 1703462400000,
            doc_count: 100,
            metric: { value: 1000 }
          },
          {
            key_as_string: '2023-12-26T00:00:00Z',
            key: 1703548800000,
            doc_count: 150,
            metric: { value: 1500 }
          }
        ]
      }

      const result = ByDayAggSchema.parse(validByDayAgg)
      expect(result.buckets).toHaveLength(2)
      expect(result.buckets[0].metric.value).toBe(1000)
    })

    it('should validate empty buckets array', () => {
      const emptyByDayAgg = { buckets: [] }

      const result = ByDayAggSchema.parse(emptyByDayAgg)
      expect(result.buckets).toEqual([])
    })
  })

  describe('PayerBucketSchema', () => {
    it('should validate complete payer bucket', () => {
      const validPayerBucket = {
        key: 'Aetna',
        doc_count: 200,
        services_total: {
          doc_count: 180,
          metric: { value: 1800 }
        },
        by_day: {
          buckets: [
            {
              key_as_string: '2023-12-25T00:00:00Z',
              key: 1703462400000,
              doc_count: 100,
              metric: { value: 1000 }
            }
          ]
        },
        metric: { value: 2000 }
      }

      const result = PayerBucketSchema.parse(validPayerBucket)
      expect(result.key).toBe('Aetna')
      expect(result.by_day.buckets).toHaveLength(1)
    })

    it('should validate payer bucket without optional services_total', () => {
      const minimalPayerBucket = {
        key: 'BlueCross',
        doc_count: 150,
        by_day: {
          buckets: []
        },
        metric: { value: 1500 }
      }

      const result = PayerBucketSchema.parse(minimalPayerBucket)
      expect(result.services_total).toBeUndefined()
      expect(result.by_day.buckets).toEqual([])
    })
  })

  describe('ByPayerAggSchema', () => {
    it('should validate complete payer aggregation', () => {
      const validByPayerAgg = {
        doc_count_error_upper_bound: 0,
        sum_other_doc_count: 5,
        buckets: [
          {
            key: 'Aetna',
            doc_count: 120,
            by_day: { buckets: [] },
            metric: { value: 1200 }
          },
          {
            key: 'BlueCross',
            doc_count: 80,
            by_day: { buckets: [] },
            metric: { value: 800 }
          }
        ]
      }

      const result = ByPayerAggSchema.parse(validByPayerAgg)
      expect(result.buckets).toHaveLength(2)
      expect(result.doc_count_error_upper_bound).toBe(0)
    })

    it('should validate payer aggregation without optional fields', () => {
      const minimalByPayerAgg = {
        buckets: [
          {
            key: 'Medicare',
            doc_count: 50,
            by_day: { buckets: [] },
            metric: { value: 500 }
          }
        ]
      }

      const result = ByPayerAggSchema.parse(minimalByPayerAgg)
      expect(result.doc_count_error_upper_bound).toBeUndefined()
      expect(result.sum_other_doc_count).toBeUndefined()
    })
  })

  describe('AggregationsSchema', () => {
    it('should validate complete aggregations object', () => {
      const validAggregations = {
        services_total: {
          doc_count: 1000,
          metric: { value: 10000 }
        },
        by_day: {
          buckets: [
            {
              key_as_string: '2023-12-25T00:00:00Z',
              doc_count: 500,
              metric: { value: 5000 }
            }
          ]
        },
        by_payer: {
          buckets: [
            {
              key: 'Aetna',
              doc_count: 300,
              by_day: { buckets: [] },
              metric: { value: 3000 }
            }
          ]
        }
      }

      const result = AggregationsSchema.parse(validAggregations)
      expect(result.services_total?.metric.value).toBe(10000)
      expect(result.by_day?.buckets).toHaveLength(1)
      expect(result.by_payer?.buckets).toHaveLength(1)
    })

    it('should validate empty aggregations object', () => {
      const emptyAggregations = {}

      const result = AggregationsSchema.parse(emptyAggregations)
      expect(result.services_total).toBeUndefined()
      expect(result.by_day).toBeUndefined()
      expect(result.by_payer).toBeUndefined()
    })

    it('should validate aggregations with only some fields', () => {
      const partialAggregations = {
        by_day: {
          buckets: []
        }
      }

      const result = AggregationsSchema.parse(partialAggregations)
      expect(result.by_day?.buckets).toEqual([])
      expect(result.services_total).toBeUndefined()
      expect(result.by_payer).toBeUndefined()
    })
  })

  describe('EsSearchResponseSchema', () => {
    it('should validate complete ElasticSearch response', () => {
      const validEsResponse = {
        took: 25,
        timed_out: false,
        _shards: {
          total: 1,
          successful: 1,
          skipped: 0,
          failed: 0
        },
        hits: {
          total: {
            value: 500,
            relation: 'eq' as const
          },
          max_score: null,
          hits: []
        },
        aggregations: {
          by_day: {
            buckets: [
              {
                key_as_string: '2023-12-25T00:00:00Z',
                doc_count: 250,
                metric: { value: 2500 }
              }
            ]
          }
        }
      }

      const result = EsSearchResponseSchema.parse(validEsResponse)
      expect(result.took).toBe(25)
      expect(result.aggregations?.by_day?.buckets).toHaveLength(1)
    })

    it('should validate response without aggregations', () => {
      const responseWithoutAggs = {
        took: 10,
        timed_out: false,
        _shards: {
          total: 1,
          successful: 1,
          skipped: 0,
          failed: 0
        },
        hits: {
          total: {
            value: 0,
            relation: 'eq' as const
          },
          max_score: null,
          hits: []
        }
      }

      const result = EsSearchResponseSchema.parse(responseWithoutAggs)
      expect(result.aggregations).toBeUndefined()
    })

    it('should pass through additional fields due to passthrough()', () => {
      const responseWithExtraFields = {
        took: 15,
        timed_out: false,
        _shards: {
          total: 1,
          successful: 1,
          skipped: 0,
          failed: 0
        },
        hits: {
          total: {
            value: 100,
            relation: 'eq' as const
          },
          max_score: 1.0,
          hits: []
        },
        extra_field: 'should be preserved',
        another_field: { nested: 'data' }
      }

      const result = EsSearchResponseSchema.parse(
        responseWithExtraFields
      ) as any
      expect(result.extra_field).toBe('should be preserved')
      expect(result.another_field.nested).toBe('data')
    })
  })

  describe('EsWithByDaySchema', () => {
    it('should validate response with by_day aggregation', () => {
      const validByDayResponse = {
        aggregations: {
          by_day: {
            buckets: [
              {
                key_as_string: '2023-12-25T00:00:00Z',
                key: 1703462400000,
                doc_count: 100,
                metric: { value: 1000 }
              },
              {
                key_as_string: '2023-12-26T00:00:00Z',
                key: 1703548800000,
                doc_count: 150,
                metric: { value: 1500 }
              }
            ]
          }
        }
      }

      const result = EsWithByDaySchema.parse(validByDayResponse)
      expect(result.aggregations.by_day.buckets).toHaveLength(2)
    })

    it('should reject response without by_day aggregation', () => {
      const invalidResponse = {
        aggregations: {
          by_payer: {
            buckets: []
          }
        }
      }

      expect(() => EsWithByDaySchema.parse(invalidResponse)).toThrow()
    })

    it('should reject response without aggregations', () => {
      const invalidResponse = {}

      expect(() => EsWithByDaySchema.parse(invalidResponse)).toThrow()
    })
  })

  describe('EsWithByPayerSchema', () => {
    it('should validate response with by_payer aggregation', () => {
      const validByPayerResponse = {
        aggregations: {
          by_payer: {
            buckets: [
              {
                key: 'Aetna',
                doc_count: 120,
                by_day: {
                  buckets: [
                    {
                      key_as_string: '2023-12-25T00:00:00Z',
                      doc_count: 60,
                      metric: { value: 600 }
                    }
                  ]
                },
                metric: { value: 1200 }
              }
            ]
          }
        }
      }

      const result = EsWithByPayerSchema.parse(validByPayerResponse)
      expect(result.aggregations.by_payer.buckets).toHaveLength(1)
      expect(result.aggregations.by_payer.buckets[0].key).toBe('Aetna')
    })

    it('should reject response without by_payer aggregation', () => {
      const invalidResponse = {
        aggregations: {
          by_day: {
            buckets: []
          }
        }
      }

      expect(() => EsWithByPayerSchema.parse(invalidResponse)).toThrow()
    })

    it('should reject response without aggregations', () => {
      const invalidResponse = {}

      expect(() => EsWithByPayerSchema.parse(invalidResponse)).toThrow()
    })
  })

  describe('Type Exports', () => {
    it('should export correct TypeScript types', () => {
      // Test that the exported types are correctly inferred
      const esResponse: EsSearchResponse = {
        took: 10,
        timed_out: false,
        _shards: {
          total: 1,
          successful: 1,
          skipped: 0,
          failed: 0
        },
        hits: {
          total: {
            value: 100,
            relation: 'eq'
          },
          max_score: null,
          hits: []
        }
      }

      const byDayResponse: EsByDay = {
        aggregations: {
          by_day: {
            buckets: []
          }
        }
      }

      const byPayerResponse: EsByPayer = {
        aggregations: {
          by_payer: {
            buckets: []
          }
        }
      }

      expect(esResponse.took).toBe(10)
      expect(byDayResponse.aggregations.by_day.buckets).toEqual([])
      expect(byPayerResponse.aggregations.by_payer.buckets).toEqual([])
    })
  })

  describe('Edge Cases and Error Handling', () => {
    it('should handle deeply nested invalid data', () => {
      const invalidNestedData = {
        aggregations: {
          by_payer: {
            buckets: [
              {
                key: 'ValidPayer',
                doc_count: 100,
                by_day: {
                  buckets: [
                    {
                      key_as_string: '2023-12-25T00:00:00Z',
                      doc_count: 'invalid_count', // Invalid type
                      metric: { value: 500 }
                    }
                  ]
                },
                metric: { value: 1000 }
              }
            ]
          }
        }
      }

      expect(() => EsWithByPayerSchema.parse(invalidNestedData)).toThrow()
    })

    it('should handle invalid metric preprocessing scenarios', () => {
      const invalidMetricData = {
        value: 'not_a_number_string'
      }

      expect(() => MetricSchema.parse(invalidMetricData)).toThrow()
    })

    it('should handle extreme numeric values in preprocessing', () => {
      const validValues = [
        { value: Number.MAX_SAFE_INTEGER },
        { value: Number.MIN_SAFE_INTEGER },
        { value: 0 },
        { value: -0 }
      ]

      const invalidValues = [{ value: Number.NaN }]

      validValues.forEach(testValue => {
        const result = MetricSchema.parse(testValue)
        expect(result.value).toBe(testValue.value)
      })

      invalidValues.forEach(testValue => {
        expect(() => MetricSchema.parse(testValue)).toThrow()
      })
    })
  })

  describe('Query Schemas', () => {
    describe('WildcardQuerySchema', () => {
      it('should validate valid wildcard query', () => {
        const validWildcardQuery = {
          wildcard: {
            field_name: {
              value: 'search_term*',
              case_insensitive: true
            }
          }
        }

        const result = WildcardQuerySchema.parse(validWildcardQuery)
        expect(result).toEqual(validWildcardQuery)
      })

      it('should validate wildcard query without case_insensitive', () => {
        const validWildcardQuery = {
          wildcard: {
            field_name: {
              value: 'search_term*'
            }
          }
        }

        const result = WildcardQuerySchema.parse(validWildcardQuery)
        expect(result).toEqual(validWildcardQuery)
      })

      it('should reject wildcard query with missing value', () => {
        const invalidWildcardQuery = {
          wildcard: {
            field_name: {
              case_insensitive: true
            }
          }
        }

        expect(() => WildcardQuerySchema.parse(invalidWildcardQuery)).toThrow()
      })

      it('should reject wildcard query with invalid case_insensitive type', () => {
        const invalidWildcardQuery = {
          wildcard: {
            field_name: {
              value: 'search_term*',
              case_insensitive: 'true'
            }
          }
        }

        expect(() => WildcardQuerySchema.parse(invalidWildcardQuery)).toThrow()
      })
    })

    describe('BoolQuerySchema', () => {
      it('should validate valid bool query with all clauses', () => {
        const validBoolQuery = {
          bool: {
            must: [{ term: { field1: 'value1' } }],
            should: [{ term: { field2: 'value2' } }],
            filter: [{ range: { field3: { gte: 10 } } }],
            must_not: [{ term: { field4: 'value4' } }],
            minimum_should_match: 1
          }
        }

        const result = BoolQuerySchema.parse(validBoolQuery)
        expect(result).toEqual(validBoolQuery)
      })

      it('should validate bool query with only must clause', () => {
        const validBoolQuery = {
          bool: {
            must: [{ term: { field1: 'value1' } }]
          }
        }

        const result = BoolQuerySchema.parse(validBoolQuery)
        expect(result).toEqual(validBoolQuery)
      })

      it('should validate bool query with string minimum_should_match', () => {
        const validBoolQuery = {
          bool: {
            should: [{ term: { field1: 'value1' } }],
            minimum_should_match: '50%'
          }
        }

        const result = BoolQuerySchema.parse(validBoolQuery)
        expect(result).toEqual(validBoolQuery)
      })

      it('should validate empty bool query', () => {
        const validBoolQuery = {
          bool: {}
        }

        const result = BoolQuerySchema.parse(validBoolQuery)
        expect(result).toEqual(validBoolQuery)
      })

      it('should reject bool query with invalid minimum_should_match type', () => {
        const invalidBoolQuery = {
          bool: {
            should: [{ term: { field1: 'value1' } }],
            minimum_should_match: true
          }
        }

        expect(() => BoolQuerySchema.parse(invalidBoolQuery)).toThrow()
      })
    })

    describe('MultiMatchQuerySchema', () => {
      it('should validate valid multi_match query with all options', () => {
        const validMultiMatchQuery = {
          multi_match: {
            query: 'search text',
            fields: ['field1', 'field2'],
            type: 'cross_fields',
            operator: 'and',
            minimum_should_match: 2,
            fuzziness: 'AUTO',
            analyzer: 'standard',
            boost: 1.5
          }
        }

        const result = MultiMatchQuerySchema.parse(validMultiMatchQuery)
        expect(result).toEqual(validMultiMatchQuery)
      })

      it('should validate minimal multi_match query', () => {
        const validMultiMatchQuery = {
          multi_match: {
            query: 'search text',
            fields: ['field1', 'field2']
          }
        }

        const result = MultiMatchQuerySchema.parse(validMultiMatchQuery)
        expect(result).toEqual(validMultiMatchQuery)
      })

      it('should validate multi_match query with different type values', () => {
        const types = [
          'best_fields',
          'most_fields',
          'cross_fields',
          'phrase',
          'phrase_prefix',
          'bool_prefix'
        ]

        types.forEach(type => {
          const validMultiMatchQuery = {
            multi_match: {
              query: 'search text',
              fields: ['field1', 'field2'],
              type: type as any
            }
          }

          const result = MultiMatchQuerySchema.parse(validMultiMatchQuery)
          expect(result.multi_match.type).toBe(type)
        })
      })

      it('should validate multi_match query with different operators', () => {
        const operators = ['and', 'or']

        operators.forEach(operator => {
          const validMultiMatchQuery = {
            multi_match: {
              query: 'search text',
              fields: ['field1', 'field2'],
              operator: operator as any
            }
          }

          const result = MultiMatchQuerySchema.parse(validMultiMatchQuery)
          expect(result.multi_match.operator).toBe(operator)
        })
      })

      it('should reject multi_match query with missing required fields', () => {
        const invalidMultiMatchQuery = {
          multi_match: {
            query: 'search text'
            // missing fields
          }
        }

        expect(() =>
          MultiMatchQuerySchema.parse(invalidMultiMatchQuery)
        ).toThrow()
      })

      it('should reject multi_match query with invalid type', () => {
        const invalidMultiMatchQuery = {
          multi_match: {
            query: 'search text',
            fields: ['field1', 'field2'],
            type: 'invalid_type'
          }
        }

        expect(() =>
          MultiMatchQuerySchema.parse(invalidMultiMatchQuery)
        ).toThrow()
      })

      it('should reject multi_match query with invalid operator', () => {
        const invalidMultiMatchQuery = {
          multi_match: {
            query: 'search text',
            fields: ['field1', 'field2'],
            operator: 'invalid_operator'
          }
        }

        expect(() =>
          MultiMatchQuerySchema.parse(invalidMultiMatchQuery)
        ).toThrow()
      })

      it('should validate multi_match query with numeric fuzziness', () => {
        const validMultiMatchQuery = {
          multi_match: {
            query: 'search text',
            fields: ['field1', 'field2'],
            fuzziness: 2
          }
        }

        const result = MultiMatchQuerySchema.parse(validMultiMatchQuery)
        expect(result.multi_match.fuzziness).toBe(2)
      })

      it('should validate multi_match query with string minimum_should_match', () => {
        const validMultiMatchQuery = {
          multi_match: {
            query: 'search text',
            fields: ['field1', 'field2'],
            minimum_should_match: '75%'
          }
        }

        const result = MultiMatchQuerySchema.parse(validMultiMatchQuery)
        expect(result.multi_match.minimum_should_match).toBe('75%')
      })
    })

    describe('SearchQuerySchema', () => {
      it('should validate wildcard query as SearchQuery', () => {
        const wildcardQuery = {
          wildcard: {
            field_name: {
              value: 'search_term*',
              case_insensitive: true
            }
          }
        }

        const result = SearchQuerySchema.parse(wildcardQuery)
        expect(result).toEqual(wildcardQuery)
      })

      it('should validate bool query as SearchQuery', () => {
        const boolQuery = {
          bool: {
            must: [{ term: { field1: 'value1' } }]
          }
        }

        const result = SearchQuerySchema.parse(boolQuery)
        expect(result).toEqual(boolQuery)
      })

      it('should validate multi_match query as SearchQuery', () => {
        const multiMatchQuery = {
          multi_match: {
            query: 'search text',
            fields: ['field1', 'field2']
          }
        }

        const result = SearchQuerySchema.parse(multiMatchQuery)
        expect(result).toEqual(multiMatchQuery)
      })

      it('should reject invalid query type', () => {
        const invalidQuery = {
          invalid_query_type: {
            field: 'value'
          }
        }

        expect(() => SearchQuerySchema.parse(invalidQuery)).toThrow()
      })
    })
  })
})
