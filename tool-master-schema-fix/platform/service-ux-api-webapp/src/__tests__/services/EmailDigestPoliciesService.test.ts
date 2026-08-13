import { z } from 'zod'
import {
  createFixture,
  createFixtures
} from '@/library-common-resources/testing/utils'
import { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { TestUtils } from '@/src/lib/tests/TestUtils'

const PolicyBotPolicySchema = z.object({
  policy_id: z.union([z.string(), z.number()]).optional(),
  plan_policy_id: z.string().optional(),
  id: z.union([z.string(), z.number()]).optional(),
  name: z.string().optional(),
  policy_name: z.string().optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  summary: z.string().optional(),
  date_effective: z.string().optional(),
  effective_date: z.string().optional(),
  date_active: z.string().optional(),
  updated_at: z.string().optional(),
  last_updated: z.string().optional(),
  modified_at: z.string().optional(),
  date_updated: z.string().optional(),
  file_url: z.string().optional(),
  policy_url: z.string().optional(),
  document_url: z.string().optional(),
  url: z.string().optional(),
  plan_name: z.string().optional(),
  payer_name: z.string().optional(),
  company_name: z.string().optional(),
  plan: z
    .union([
      z.string(),
      z.object({
        name: z.string().optional(),
        plan_name: z.string().optional(),
        payer_name: z.string().optional(),
        company_name: z.string().optional()
      })
    ])
    .optional()
})

const PolicyBotResponseFixtureSchema = z.object({
  data: z.array(PolicyBotPolicySchema)
})

const PolicyBotLimitedPolicyFixtureSchema = z.object({
  plan_policy_id: z.string(),
  name: z.string(),
  date_effective: z.string(),
  updated_at: z.string(),
  plan: z.object({
    name: z.string()
  })
})

function buildRequest(): EmailDigestDomain.EmailDigestWidgetKeyUpdatesPoliciesChangesRequest {
  const request = createFixture(
    EmailDigestDomain.validators
      .EmailDigestWidgetKeyUpdatesPoliciesChangesRequestSchema
  )

  request.dateRange = {
    start: '2026-01-01',
    end: '2026-01-07'
  }
  request.organizationIds = ['org-1']
  request.policyBotPlanFilter = undefined

  return request
}

function buildPolicyBotResponse(): z.infer<
  typeof PolicyBotResponseFixtureSchema
> {
  const response = createFixture(PolicyBotResponseFixtureSchema)

  response.data = [
    {
      plan_policy_id: '1001',
      name: 'Policy A',
      date_effective: '2026-01-03',
      updated_at: '2026-01-03',
      file_url: 'https://example.com/policy-a',
      plan: { name: 'Plan One' }
    },
    {
      plan_policy_id: '1002',
      name: 'Policy B',
      date_effective: '2025-12-01',
      updated_at: '2026-01-05',
      file_url: 'https://example.com/policy-b',
      plan: { name: 'Plan One' }
    }
  ]

  return response
}

function buildResponseFixture(): EmailDigestDomain.EmailDigestWidgetKeyUpdatesPoliciesChangesResponse {
  const response = createFixture(
    EmailDigestDomain.validators
      .EmailDigestWidgetKeyUpdatesPoliciesChangesResponseSchema,
    { randomizeFixtureValues: false }
  )

  response.data = {
    total_new_changes: 2,
    new_policies_count: 1,
    policies_updated_count: 1,
    policies: [
      {
        type: 'update',
        name: 'Policy B',
        description: 'Plan One',
        policy_id: 1002,
        plan_name: 'Plan One',
        date_effective: '2025-12-01',
        updated_at: '2026-01-05',
        file_url: 'https://example.com/policy-b'
      },
      {
        type: 'new',
        name: 'Policy A',
        description: 'Plan One',
        policy_id: 1001,
        plan_name: 'Plan One',
        date_effective: '2026-01-03',
        updated_at: '2026-01-03',
        file_url: 'https://example.com/policy-a'
      }
    ]
  }

  return response
}

describe('EmailDigestPoliciesService', () => {
  let testEnvironment: ReturnType<typeof TestUtils.createTestEnvironment>
  let emailDigestPoliciesService: ReturnType<
    typeof TestUtils.createTestEnvironment
  >['emailDigestPoliciesService']

  beforeEach(() => {
    testEnvironment = TestUtils.createTestEnvironment()
    emailDigestPoliciesService = testEnvironment.emailDigestPoliciesService
    testEnvironment.mockClear()
    vi.clearAllMocks()
  })

  it('builds the widget response from the PolicyBot payload', () => {
    const result = emailDigestPoliciesService.buildPoliciesChangesResponse(
      buildPolicyBotResponse(),
      buildRequest().dateRange
    )

    expect(result).toEqual(buildResponseFixture())
  })

  it('limits aggregated policy changes to the 50 most recent records', () => {
    const response = createFixture(PolicyBotResponseFixtureSchema)
    const policies = createFixtures(PolicyBotLimitedPolicyFixtureSchema, {
      count: 60
    })

    policies.forEach((policy, index) => {
      policy.plan_policy_id = String(1000 + index)
      policy.name = `Policy ${index}`
      policy.date_effective = '2026-01-03'
      policy.updated_at = index < 10 ? '2026-01-06' : '2026-01-05'
      policy.plan.name = 'Plan One'
    })

    response.data = policies

    const result = emailDigestPoliciesService.buildPoliciesChangesResponse(
      response,
      buildRequest().dateRange,
      50
    )
    const displayedPolicyNames = result.data?.policies.map(
      policy => policy.name
    )

    expect(result.data).toMatchObject({
      total_new_changes: 50,
      new_policies_count: 50,
      policies_updated_count: 0
    })
    expect(result.data?.policies).toHaveLength(50)
    expect(displayedPolicyNames).toEqual(
      expect.arrayContaining(['Policy 0', 'Policy 9'])
    )
    expect(displayedPolicyNames).not.toContain('Policy 59')
  })

  it('accepts alternate PolicyBot plan and effective date field names', () => {
    const response = createFixture(PolicyBotResponseFixtureSchema)

    response.data = [
      {
        plan_policy_id: '1001',
        name: 'Policy A',
        effective_date: '2026-01-03',
        updated_at: '2026-01-03',
        file_url: 'https://example.com/policy-a',
        plan: { plan_name: 'Plan One' }
      },
      {
        plan_policy_id: '1002',
        name: 'Policy B',
        date_effective: '2025-12-01',
        updated_at: '2026-01-05',
        file_url: 'https://example.com/policy-b',
        plan_name: 'Plan Two'
      }
    ]

    const result = emailDigestPoliciesService.buildPoliciesChangesResponse(
      response,
      buildRequest().dateRange
    )

    expect(result).toEqual({
      data: {
        total_new_changes: 2,
        new_policies_count: 1,
        policies_updated_count: 1,
        policies: [
          {
            type: 'update',
            name: 'Policy B',
            description: 'Plan Two',
            policy_id: 1002,
            plan_name: 'Plan Two',
            date_effective: '2025-12-01',
            updated_at: '2026-01-05',
            file_url: 'https://example.com/policy-b'
          },
          {
            type: 'new',
            name: 'Policy A',
            description: 'Plan One',
            policy_id: 1001,
            plan_name: 'Plan One',
            date_effective: '2026-01-03',
            updated_at: '2026-01-03',
            file_url: 'https://example.com/policy-a'
          }
        ]
      }
    })
  })

  it('keeps payer and plan names separate across aliased fields', () => {
    const response = createFixture(PolicyBotResponseFixtureSchema)
    const policyA = createFixture(PolicyBotPolicySchema)
    const policyB = createFixture(PolicyBotPolicySchema, { seed: 2 })

    Object.assign(policyA, {
      policy_id: '1001',
      plan_policy_id: undefined,
      id: undefined,
      name: undefined,
      policy_name: 'Policy A',
      title: undefined,
      description: undefined,
      summary: 'Plan One summary',
      date_effective: undefined,
      effective_date: undefined,
      date_active: '2026-01-03',
      updated_at: undefined,
      last_updated: '2026-01-04',
      modified_at: undefined,
      date_updated: undefined,
      file_url: undefined,
      policy_url: 'https://example.com/policy-a',
      document_url: undefined,
      url: undefined,
      plan_name: undefined,
      payer_name: undefined,
      company_name: undefined,
      plan: { name: 'Plan One', payer_name: 'Payer One' }
    })

    Object.assign(policyB, {
      policy_id: undefined,
      plan_policy_id: undefined,
      id: '1002',
      name: undefined,
      policy_name: undefined,
      title: 'Policy B',
      description: 'Plan Two',
      summary: undefined,
      date_effective: undefined,
      effective_date: '2025-12-01',
      date_active: undefined,
      updated_at: undefined,
      last_updated: undefined,
      modified_at: '2026-01-05',
      date_updated: undefined,
      file_url: undefined,
      policy_url: undefined,
      document_url: undefined,
      url: 'https://example.com/policy-b',
      plan_name: 'Plan Two',
      payer_name: undefined,
      company_name: 'Payer Two',
      plan: undefined
    })

    response.data = [policyA, policyB]

    const result = emailDigestPoliciesService.buildPoliciesChangesResponse(
      response,
      buildRequest().dateRange
    )

    expect(result).toEqual({
      data: {
        total_new_changes: 2,
        new_policies_count: 1,
        policies_updated_count: 1,
        policies: [
          {
            type: 'update',
            name: 'Policy B',
            description: 'Plan Two',
            policy_id: 1002,
            payer_name: 'Payer Two',
            plan_name: 'Plan Two',
            date_effective: '2025-12-01',
            updated_at: '2026-01-05',
            file_url: 'https://example.com/policy-b'
          },
          {
            type: 'new',
            name: 'Policy A',
            description: 'Plan One summary',
            policy_id: 1001,
            payer_name: 'Payer One',
            plan_name: 'Plan One',
            date_effective: '2026-01-03',
            updated_at: '2026-01-04',
            file_url: 'https://example.com/policy-a'
          }
        ]
      }
    })
  })

  it('returns an empty response when no policies fall in range', () => {
    const response = createFixture(PolicyBotResponseFixtureSchema)
    response.data = [
      {
        plan_policy_id: '3001',
        name: 'Old Policy',
        date_effective: '2025-10-01',
        updated_at: '2025-10-02',
        plan: { name: 'Old Plan' }
      }
    ]

    const result = emailDigestPoliciesService.buildPoliciesChangesResponse(
      response,
      buildRequest().dateRange
    )

    expect(result).toEqual(emailDigestPoliciesService.toEmptyResponse())
  })

  it('skips policies without explicit IDs', () => {
    const response = createFixture(PolicyBotResponseFixtureSchema)
    response.data = [
      {
        name: 'Policy Without Id',
        date_effective: '2026-01-03',
        updated_at: '2026-01-03',
        plan: { name: 'Plan One' }
      }
    ]

    const result = emailDigestPoliciesService.buildPoliciesChangesResponse(
      response,
      buildRequest().dateRange
    )

    expect(result).toEqual(emailDigestPoliciesService.toEmptyResponse())
  })

  it('retrieves the PolicyBot API key from AKV before calling PolicyBot', async () => {
    testEnvironment.spies.dataService.spyFor('getKeyValue').mockResolvedValue({
      key: 'policy-bot-api-key',
      value: 'policybot-api-key'
    })

    testEnvironment.spies.fetchClient.spyFor('post').mockResolvedValue({
      data: buildPolicyBotResponse(),
      status: 200,
      statusText: 'OK',
      headers: {},
      config: {}
    })

    await emailDigestPoliciesService.getWidgetPoliciesChanges(buildRequest())

    expect(
      testEnvironment.spies.dataService.spyFor('getKeyValue')
    ).toHaveBeenCalledWith(
      'policy-bot-api-key',
      'email-digest-policies',
      'system'
    )
    expect(
      testEnvironment.spies.fetchClient.spyFor('post')
    ).toHaveBeenCalledWith(
      expect.stringContaining(
        testEnvironment.appConfig.policyBotPoliciesQueryUrl
      ),
      JSON.stringify({}),
      {
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'Api-Key': 'policybot-api-key'
        }
      }
    )
  })

  it('reuses the PolicyBot API key after the first AKV lookup', async () => {
    testEnvironment.spies.dataService.spyFor('getKeyValue').mockResolvedValue({
      key: 'policy-bot-api-key',
      value: 'policybot-api-key'
    })

    testEnvironment.spies.fetchClient.spyFor('post').mockResolvedValue({
      data: buildPolicyBotResponse(),
      status: 200,
      statusText: 'OK',
      headers: {},
      config: {}
    })

    await emailDigestPoliciesService.getWidgetPoliciesChanges(buildRequest())
    await emailDigestPoliciesService.getWidgetPoliciesChanges(buildRequest())

    expect(
      testEnvironment.spies.dataService.spyFor('getKeyValue')
    ).toHaveBeenCalledTimes(1)
  })

  it('returns an empty response when the PolicyBot API key is unavailable in AKV', async () => {
    testEnvironment.spies.dataService
      .spyFor('getKeyValue')
      .mockRejectedValue(new Error('missing key'))

    const result = await emailDigestPoliciesService.getWidgetPoliciesChanges(
      buildRequest()
    )

    expect(result).toEqual(emailDigestPoliciesService.toEmptyResponse())
    expect(
      testEnvironment.spies.fetchClient.spyFor('post')
    ).not.toHaveBeenCalled()
  })
})
