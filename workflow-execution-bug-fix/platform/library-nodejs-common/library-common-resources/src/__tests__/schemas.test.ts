import { describe, expect, it } from 'vitest'
import { Schemas } from '../schemas'

describe('Generated Schemas', () => {
  it('should validate a valid payload', () => {
    const org = {
      id: 'org_123',
      name: 'Test Organization',
      description: 'A test organization',
      frequency: 'daily',
      frequency_start_time: new Date().toISOString(),
      connection_id: 'conn_456',
      ehr_vendor_id: 'ehr_789',
      administrators: ['admin1', 'admin2'],
      updated_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      status: 'healthy',
      notes: true
    } satisfies Schemas.Organization

    const results = Schemas.validators.organization.safeParse(org)

    expect(results.success).toBe(true)
  })

  it('should invalidate an incorrect payload', () => {
    const org = {
      id: 'org_123',
      name: 'Test Organization',
      description: 'A test organization',
      frequency: 'daily',
      frequency_start_time: new Date().toISOString(),
      connection_id: 'conn_456',
      ehr_vendor_id: 'ehr_789',
      administrators: ['admin1', 'admin2'],
      updated_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      status: 'healthy',
      notes: true
    } satisfies Schemas.Organization

    // @ts-expect-error Invalid type for testing purposes
    org.status = false

    const results = Schemas.validators.organization.safeParse(org)

    expect(results.success).toBe(false)
  })

  it('should accept additional properties by default even if additionalProperties is set to true in common JSON schemas', () => {
    const org = {
      id: 'org_123',
      name: 'Test Organization',
      description: 'A test organization',
      frequency: 'daily',
      frequency_start_time: new Date().toISOString(),
      connection_id: 'conn_456',
      ehr_vendor_id: 'ehr_789',
      administrators: ['admin1', 'admin2'],
      updated_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      status: 'healthy',
      notes: true
    } satisfies Schemas.Organization

    // @ts-expect-error Invalid type for testing purposes
    org.updatedAt = new Date().toISOString()

    const results = Schemas.validators.organization.safeParse(org)

    expect(results.success).toBe(true)
    expect(results.data).not.toHaveProperty('updatedAt')
  })

  it('should accept additional properties if the property is an object without properties defined', () => {
    const payload = {
      inputs: {
        foo: 'bar'
      },
      outputs: {
        baz: 123
      }
    } satisfies Schemas.InputOutput

    const results = Schemas.validators.inputOutput.safeParse(payload)

    expect(results.success).toBe(true)
    expect(results.data).toHaveProperty('inputs.foo')
    expect(results.data).toHaveProperty('outputs.baz')
  })
})
