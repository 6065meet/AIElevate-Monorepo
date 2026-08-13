import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { EHRVendorDomain } from '@/library-common-resources/validators/domains/EHRVendor'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { OrganizationEntity } from '@/src/entities/OrganizationEntity'
import { createTestContext } from '@/src/test/createTestContext'
import { DEFAULT_TEST_FEATURE_FLAGS } from '@/src/test/defaultFeatureFlags'
import { createEhrConnectionRowData } from '../EhrConnectionRowData'

const SHOW_ATHENAHEALTH_VENDOR_FLAG =
  'release-ux-ai-14415-show-athenahealth-vendor' as const
const SHOW_PARAGON_VENDOR_FLAG =
  'release-ux-ai-14767-show-paragon-vendor' as const

const EHR_VENDORS: EHRVendorDomain.EHRVendor[] = [
  { id: 'athena', name: 'Athenahealth' },
  { id: 'nextgen', name: 'NextGen' },
  // Unknown vendor: seeded in the backend but with no create flow on the
  // front-end — must never appear in the create dropdown.
  { id: 'epic-athena-partner', name: 'Epic Athena Partner' },
  { id: 'paragon', name: 'Paragon Denali' }
]
const [ATHENA, NEXTGEN, , PARAGON] = EHR_VENDORS

// Mirrors how the connection-manager backend actually serializes a stored api
// connection: unset optional fields (headers, test, and the oauth2 auth's
// scopes/audience/token_request_*) come back as explicit `null`, not
// undefined/omitted — see the comment on APITestResponseConfigSchema.
const API_CONNECTION: ConnectionDomain.ConnectionGetResponse = {
  id: 'conn-sql-1',
  name: 'Athena API Connection',
  type: 'api',
  frequency: 'daily',
  config: {
    type: 'api',
    url: 'https://api.athena.com/',
    headers: null,
    auth: {
      type: 'oauth2_client_credentials',
      token_url: 'https://api.athena.com/oauth2/v1/token',
      client_id: 'client-123',
      client_secret: 'secret-abc',
      token_endpoint_auth_method: 'client_secret_basic',
      scopes: ['read'],
      audience: null,
      token_request_headers: null,
      token_request_fields: null
    },
    test: null
  },
  error: null,
  last_processed_at: null,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: null
}

function buildOrganizationEntity(): OrganizationEntity {
  const organizationData =
    OrganizationDomain.validators.OrganizationSummaryGetResponseSchema.parse({
      id: 'org-1',
      name: 'Athena Org',
      description: '',
      ehr_vendor_id: 'athena',
      ehr_vendor_name: 'Athenahealth',
      administrators: ['admin@example.com'],
      notes: false,
      status: 'healthy',
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
      connection_id: API_CONNECTION.id,
      connection_ids: [API_CONNECTION.id],
      connection: API_CONNECTION,
      connections: [API_CONNECTION]
    })

  return OrganizationEntity.fromApiData(organizationData)
}

describe('UpsertOrganizationDetailsFormStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  async function setup({
    showAthenahealthVendor = false,
    showParagonVendor = false
  }: {
    showAthenahealthVendor?: boolean
    showParagonVendor?: boolean
  } = {}) {
    const environment = testContext.createEnvironment()

    environment.spies.featureFlagsRestService
      .spyFor('getFeatureFlags')
      .mockResolvedValue({
        ...DEFAULT_TEST_FEATURE_FLAGS,
        [SHOW_ATHENAHEALTH_VENDOR_FLAG]: showAthenahealthVendor,
        [SHOW_PARAGON_VENDOR_FLAG]: showParagonVendor
      })
    environment.spies.featureFlagsRestService
      .spyFor('getFeatureFlagValue')
      .mockResolvedValue({
        featureFlagKey: SHOW_ATHENAHEALTH_VENDOR_FLAG,
        value: showAthenahealthVendor
      })

    const stores = testContext.createStores()
    stores.ehrConnectionStore.setEhrVendorData(EHR_VENDORS)
    await stores.rbacStore.fetchFeatureFlags()

    return stores.ehrConnectionStore
  }

  describe('ehrVendorData', () => {
    it('only offers NextGen in create mode when both flags are disabled', async () => {
      const ehrConnectionStore = await setup()

      expect(
        ehrConnectionStore.createOrganizationStore.detailsFormStore
          .ehrVendorData
      ).toEqual([NEXTGEN])
    })

    it('keeps Paragon hidden in create mode when only Athenahealth is enabled', async () => {
      const ehrConnectionStore = await setup({ showAthenahealthVendor: true })

      expect(
        ehrConnectionStore.createOrganizationStore.detailsFormStore
          .ehrVendorData
      ).toEqual([ATHENA, NEXTGEN])
    })

    it('keeps Athena hidden in create mode when only Paragon is enabled', async () => {
      const ehrConnectionStore = await setup({ showParagonVendor: true })

      expect(
        ehrConnectionStore.createOrganizationStore.detailsFormStore
          .ehrVendorData
      ).toEqual([NEXTGEN, PARAGON])
    })

    it('hides unknown vendors in create mode even when all flags are enabled', async () => {
      const ehrConnectionStore = await setup({
        showAthenahealthVendor: true,
        showParagonVendor: true
      })

      expect(
        ehrConnectionStore.createOrganizationStore.detailsFormStore
          .ehrVendorData
      ).toEqual([ATHENA, NEXTGEN, PARAGON])
    })

    it('returns all vendors in edit mode, including unknown ones, even when flags are disabled', async () => {
      const ehrConnectionStore = await setup()
      const detailsFormStore =
        ehrConnectionStore.editOrganizationStore.detailsFormStore

      detailsFormStore.initializeFromOrganization(buildOrganizationEntity())

      expect(detailsFormStore.ehrVendorData).toEqual(EHR_VENDORS)
    })
  })

  describe('save', () => {
    // Athena orgs only have an 'api' connection (no 'sql' connection), so the
    // frequency update must fall back to the primary connection rather than
    // being silently dropped. Regression test for AI-14898.
    it('updates frequency via the api connection when there is no sql connection', async () => {
      const environment = testContext.createEnvironment()
      const saveSpy = environment.spies.restService
        .spyFor('updateConnectionPartial')
        .mockResolvedValue({
          ...API_CONNECTION,
          frequency: 'every 12 hours'
        })

      const { organizationsStore, ehrConnectionStore } =
        testContext.createStores()
      vi.spyOn(organizationsStore, 'refetchOrganizations').mockResolvedValue(
        undefined
      )

      const organizationEntity = buildOrganizationEntity()
      ehrConnectionStore.setClientSideRowData([
        createEhrConnectionRowData(organizationEntity, 'Not Specified')
      ])

      const detailsFormStore =
        ehrConnectionStore.editOrganizationStore.detailsFormStore
      detailsFormStore.initializeFromOrganization(organizationEntity)
      detailsFormStore.form.setValue('frequency', 'every 12 hours')

      await detailsFormStore.save()

      expect(saveSpy).toHaveBeenCalledWith(
        API_CONNECTION.id,
        expect.objectContaining({ frequency: 'every 12 hours' })
      )

      // The real bug this guards against: RestService.updateConnectionPartial
      // safeParses the request against ConnectionUpdateRequestSchema *before*
      // making any network call. That schema models unset optional fields as
      // undefined (not nullable), so forwarding the raw GET-response config
      // (which has explicit nulls) fails validation silently client-side —
      // no console error, no network request, just a failed save.
      const [, sentRequest] = saveSpy.mock.calls[0] ?? []
      const parsedRequest =
        ConnectionDomain.validators.ConnectionUpdateRequestSchema.safeParse(
          sentRequest
        )
      expect(parsedRequest.success).toBe(true)
    })
  })
})
