import { beforeEach, describe, expect, it } from 'vitest'
import type { EHRVendorDomain } from '@/library-common-resources/validators/domains/EHRVendor'
import { createTestContext } from '@/src/test/createTestContext'

const EHR_VENDORS: EHRVendorDomain.EHRVendor[] = [
  { id: 'athena', name: 'Athenahealth' },
  { id: 'nextgen', name: 'NextGen' },
  { id: 'paragon', name: 'Paragon Denali' }
]

describe('CreateOrganizationStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  function setup() {
    const { ehrConnectionStore } = testContext.createStores()
    ehrConnectionStore.setEhrVendorData(EHR_VENDORS)

    return {
      ehrConnectionStore,
      createStore: ehrConnectionStore.createOrganizationStore
    }
  }

  describe('commitVendorFromDetailsStep', () => {
    it('does not reset downstream forms on the first commit even when values are populated', () => {
      const { createStore } = setup()

      // Simulate a user who filled the API form (e.g. via autofill) before the
      // very first commit — there is no prior committed vendor to diff against,
      // so nothing should be cleared.
      createStore.detailsFormStore.form.setValue('ehrVendorId', 'athena')
      createStore.apiFormStore.form.setValue(
        'baseUrl',
        'https://api.athena.example.com/v1/1'
      )
      createStore.apiFormStore.form.setValue('clientId', 'athena-client')

      createStore.commitVendorFromDetailsStep()

      expect(createStore.apiFormStore.form.getValue('baseUrl')).toBe(
        'https://api.athena.example.com/v1/1'
      )
      expect(createStore.apiFormStore.form.getValue('clientId')).toBe(
        'athena-client'
      )
    })

    it('resets downstream forms when the vendor id changes between commits', () => {
      const { createStore } = setup()

      // First commit: Athena.
      createStore.detailsFormStore.form.setValue('ehrVendorId', 'athena')
      createStore.commitVendorFromDetailsStep()

      // Populate the (shared) API form under Athena.
      createStore.apiFormStore.form.setValue(
        'baseUrl',
        'https://api.athena.example.com/v1/1'
      )
      createStore.apiFormStore.form.setValue('clientId', 'athena-client')
      createStore.apiFormStore.form.setValue('clientSecret', 'athena-secret')
      // And the SQL/file-share forms so we cover all three downstream stores.
      createStore.databaseFormStore.form.setValue('host', 'db.example.com')
      createStore.fileShareFormStore.form.setValue(
        'smbPath',
        'files.example.com'
      )

      // Second commit: switching to Paragon should clear every downstream form.
      createStore.detailsFormStore.form.setValue('ehrVendorId', 'paragon')
      createStore.commitVendorFromDetailsStep()

      expect(createStore.apiFormStore.form.getValue('baseUrl')).toBe('')
      expect(createStore.apiFormStore.form.getValue('clientId')).toBe('')
      expect(createStore.apiFormStore.form.getValue('clientSecret')).toBe('')
      expect(createStore.databaseFormStore.form.getValue('host')).toBe('')
      expect(createStore.fileShareFormStore.form.getValue('smbPath')).toBe('')
    })

    it('preserves downstream form values when the vendor id is unchanged between commits', () => {
      const { createStore } = setup()

      createStore.detailsFormStore.form.setValue('ehrVendorId', 'athena')
      createStore.commitVendorFromDetailsStep()

      createStore.apiFormStore.form.setValue(
        'baseUrl',
        'https://api.athena.example.com/v1/1'
      )
      createStore.apiFormStore.form.setValue('clientId', 'athena-client')

      // Simulate returning to step 1 without touching the vendor field.
      createStore.commitVendorFromDetailsStep()

      expect(createStore.apiFormStore.form.getValue('baseUrl')).toBe(
        'https://api.athena.example.com/v1/1'
      )
      expect(createStore.apiFormStore.form.getValue('clientId')).toBe(
        'athena-client'
      )
    })

    it('preserves downstream form values when the vendor is flipped and flipped back within one step-1 edit', () => {
      const { createStore } = setup()

      createStore.detailsFormStore.form.setValue('ehrVendorId', 'athena')
      createStore.commitVendorFromDetailsStep()

      createStore.apiFormStore.form.setValue(
        'baseUrl',
        'https://api.athena.example.com/v1/1'
      )
      createStore.apiFormStore.form.setValue('clientId', 'athena-client')

      // User flips to Paragon and then back to Athena before clicking Next
      // again — the intermediate value never gets committed, so no clear.
      createStore.detailsFormStore.form.setValue('ehrVendorId', 'paragon')
      createStore.detailsFormStore.form.setValue('ehrVendorId', 'athena')
      createStore.commitVendorFromDetailsStep()

      expect(createStore.apiFormStore.form.getValue('baseUrl')).toBe(
        'https://api.athena.example.com/v1/1'
      )
      expect(createStore.apiFormStore.form.getValue('clientId')).toBe(
        'athena-client'
      )
    })

    it('clears a successful connection test alongside the form on vendor change', () => {
      const { createStore } = setup()

      createStore.detailsFormStore.form.setValue('ehrVendorId', 'athena')
      createStore.commitVendorFromDetailsStep()

      // Simulate a passing test under the previous vendor.
      createStore.apiFormStore.markConnectionTestSuccess()
      expect(createStore.apiFormStore.connectionTestSuccess).toBe(true)

      createStore.detailsFormStore.form.setValue('ehrVendorId', 'nextgen')
      createStore.commitVendorFromDetailsStep()

      expect(createStore.apiFormStore.connectionTestSuccess).toBe(false)
    })
  })

  describe('reset', () => {
    it('clears the committed vendor id so a fresh drawer open re-arms the guard', () => {
      const { createStore } = setup()

      // First open: Athena committed, then form filled.
      createStore.detailsFormStore.form.setValue('ehrVendorId', 'athena')
      createStore.commitVendorFromDetailsStep()
      createStore.apiFormStore.form.setValue(
        'baseUrl',
        'https://api.athena.example.com/v1/1'
      )

      // Drawer closes and reopens.
      createStore.reset()

      // Second open with a different vendor — because reset() cleared the
      // committed vendor, this looks like a first commit and the (already
      // empty after reset) downstream forms are left alone.
      createStore.detailsFormStore.form.setValue('ehrVendorId', 'paragon')
      createStore.apiFormStore.form.setValue('baseUrl', 'not-yet-cleared')
      createStore.commitVendorFromDetailsStep()

      expect(createStore.apiFormStore.form.getValue('baseUrl')).toBe(
        'not-yet-cleared'
      )
    })
  })
})
