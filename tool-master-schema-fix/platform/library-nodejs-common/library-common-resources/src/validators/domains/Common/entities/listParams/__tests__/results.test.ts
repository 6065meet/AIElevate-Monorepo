import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  createListParamsFieldMapping,
  createListParamsSearchResultsOutputSchema
} from '../results'
import type { FieldsMetadata } from '../types'

describe('createListParamsFieldMapping', () => {
  it('derives a camelCase columnId when metadata omits one', () => {
    const mapping = createListParamsFieldMapping({
      source_modified_at: {
        type: 'date',
        filterable: true,
        sortable: true
      }
    })

    expect(mapping.columnIdToField.sourceModifiedAt).toBe('source_modified_at')
    expect(mapping.fieldToColumnId.source_modified_at).toBe('sourceModifiedAt')
  })
})

describe('createListParamsSearchResultsOutputSchema', () => {
  const FilterFieldsEnumSchema = z.enum(['id', 'name', 'status'])
  const SortFieldsEnumSchema = z.enum(['id', 'name', 'status'])

  it('uses partial DataItemSchema for distinctData by default', () => {
    const DataItemSchema = z.object({
      id: z.string(),
      name: z.string(),
      status: z.string()
    })

    const schema = createListParamsSearchResultsOutputSchema({
      DataItemSchema,
      FilterFieldsEnumSchema,
      SortFieldsEnumSchema
    })

    const parsed = schema.parse({
      data: [],
      distinctData: [{ status: 'active' }],
      metadata: {}
    })

    expect(parsed.distinctData).toEqual([{ status: 'active' }])
  })

  it('uses explicit DistinctDataItemSchema when provided', () => {
    const DataItemSchema = z.object({
      id: z.string(),
      name: z.string(),
      status: z.string()
    })

    const DistinctDataItemSchema = z
      .object({
        status: z.string()
      })
      .strict()

    const schema = createListParamsSearchResultsOutputSchema({
      DataItemSchema,
      DistinctDataItemSchema,
      FilterFieldsEnumSchema,
      SortFieldsEnumSchema
    })

    expect(() =>
      schema.parse({
        data: [],
        distinctData: [{ status: 'active', unexpected: 'value' }],
        metadata: {}
      })
    ).toThrowError()

    const parsed = schema.parse({
      data: [],
      distinctData: [{ status: 'active' }],
      metadata: {}
    })

    expect(parsed.distinctData).toEqual([{ status: 'active' }])
  })
  it('creates distinctable-only default distinctData schema when fieldsMetadata is provided', () => {
    const DataItemSchema = z.object({
      id: z.string(),
      name: z.string(),
      status: z.string().optional()
    })

    const fieldsMetadata: FieldsMetadata = {
      id: {
        type: 'keyword',
        filterable: true
      },
      name: {
        type: 'keyword',
        filterable: true
      },
      status: {
        type: 'keyword',
        filterable: true,
        distinctable: true
      }
    }

    const schema = createListParamsSearchResultsOutputSchema({
      DataItemSchema,
      FilterFieldsEnumSchema,
      SortFieldsEnumSchema,
      fieldsMetadata
    })

    const valid = {
      data: [{ id: '1', name: 'John', status: 'active' }],
      distinctData: [{ status: 'active' }],
      metadata: {}
    }

    expect(schema.parse(valid).distinctData).toEqual([{ status: 'active' }])

    const invalid = {
      ...valid,
      distinctData: [{ name: 'John' }]
    }

    expect(() => schema.parse(invalid)).toThrow()
  })
})
