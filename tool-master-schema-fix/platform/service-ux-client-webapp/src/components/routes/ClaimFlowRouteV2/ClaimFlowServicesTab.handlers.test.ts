import { describe, expect, it } from 'vitest'
import type { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
import { ClaimFlowV2ServiceEntity } from '@/src/entities/ClaimFlowV2ServiceEntity'
import { ClaimFlowServicesV2Store } from '@/src/stores/ClaimFlowServicesV2Store'
import { createTestContext } from '@/src/test/createTestContext'
import { handleDownloadEDI } from './ClaimFlowServicesTab.handlers'

function createService(
  claimDocumentId?: string
): ServiceDomain.ServiceListItem {
  return {
    id: 'SVC-001',
    claimId: 'CLM-001',
    claimDocumentId,
    encounterId: 'ENC-001',
    description: 'Office Visit',
    procedureCode: '99213',
    procedureType: 'CPT',
    denialCodeItems: [],
    daysUntilDue: 10,
    billedAmount: 250,
    paidAmount: 200,
    deniedAmount: 50,
    potentialAmount: 100,
    appealStatus: 'created',
    serviceStart: '2026-01-01',
    serviceEnd: '2026-01-02',
    patientId: 'PAT-001',
    patientName: 'Jane Doe',
    payer: {
      id: 'payer-1',
      name: 'Aetna'
    },
    organizationId: 'org-1'
  }
}

function createStoreAndEntity(claimDocumentId?: string) {
  const testContext = createTestContext()
  const { rootStore } = testContext.createStores()
  const store = new ClaimFlowServicesV2Store(rootStore)
  const entity = ClaimFlowV2ServiceEntity.createEntity(
    createService(claimDocumentId),
    { t: store.t }
  )

  return { store, entity }
}

describe('handleDownloadEDI', () => {
  it('selects the resolved parent claim document for download', () => {
    const { store, entity } = createStoreAndEntity('claim-doc-1')

    handleDownloadEDI(store)(entity)

    expect(store.ediForDownload).toEqual(
      expect.objectContaining({
        claimId: 'claim-doc-1',
        filename: 'Claim_CLM-001.edi'
      })
    )
  })

  it('does not start a download when the parent claim document is unresolved', () => {
    const { store, entity } = createStoreAndEntity()

    handleDownloadEDI(store)(entity)

    expect(store.ediForDownload).toBeNull()
  })
})
