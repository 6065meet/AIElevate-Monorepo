import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { EhrConnectionRowData } from './EhrConnectionRowData'

export interface PersistedConnectionPartialTestResult {
  connectionId: string
  response: ConnectionDomain.ConnectionTestResponse
}

interface TestConnectionWithPersistedConnectionParams<
  TConfig extends ConnectionDomain.ConnectionPartialTestBodyWithOrg['config']
> {
  organizationId: string | null
  rowData: EhrConnectionRowData[] | undefined
  resolveConnectionId: (
    organization: EhrConnectionRowData
  ) => string | undefined
  buildConfig: () => TConfig
  testConnectionWithPartialUpdate: (request: {
    connectionId: string
    orgId?: string
    partialUpdate: {
      config: TConfig
    }
  }) => Promise<ConnectionDomain.ConnectionTestResponse>
}

export async function testConnectionWithPersistedConnection<
  TConfig extends ConnectionDomain.ConnectionPartialTestBodyWithOrg['config']
>(
  params: TestConnectionWithPersistedConnectionParams<TConfig>
): Promise<PersistedConnectionPartialTestResult | null> {
  const {
    organizationId,
    rowData,
    resolveConnectionId,
    buildConfig,
    testConnectionWithPartialUpdate
  } = params

  if (!organizationId || !rowData) {
    return null
  }

  const organization = rowData.find(org => org.id === organizationId)
  if (!organization) {
    return null
  }

  const connectionId = resolveConnectionId(organization)
  if (!connectionId) {
    return null
  }

  const response = await testConnectionWithPartialUpdate({
    connectionId,
    orgId: organizationId,
    partialUpdate: {
      config: buildConfig()
    }
  })

  return {
    connectionId,
    response
  }
}
