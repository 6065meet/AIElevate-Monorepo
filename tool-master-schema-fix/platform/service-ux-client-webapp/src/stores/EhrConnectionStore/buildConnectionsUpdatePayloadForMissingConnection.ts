import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'

type ConnectionType = 'sql' | 'smb' | 'api'

interface BuildPayloadOptions {
  organizationData: OrganizationDomain.OrganizationSummaryGetResponse
  targetType: ConnectionType
  targetConnection: ConnectionDomain.ConnectionUpdateData
}

interface ConnectionSlot {
  id?: string
  connection?: ConnectionDomain.ConnectionGetResponse
}

function toConnectionUpdateData(
  connection: ConnectionDomain.ConnectionGetResponse
): ConnectionDomain.ConnectionUpdateData {
  if (
    connection.type === 'sql' ||
    connection.type === 'smb' ||
    connection.type === 'api'
  ) {
    return ConnectionDomain.validators.ConnectionUpdateDataSchema.parse({
      id: connection.id,
      name: connection.name,
      type: connection.type,
      frequency: connection.frequency,
      config: connection.config
    })
  }

  throw new Error(
    `Unsupported connection type "${connection.type}" in organization drawer update payload`
  )
}

function getOrganizationConnectionIds(
  organizationData: OrganizationDomain.OrganizationSummaryGetResponse
): string[] {
  return [...(organizationData.connection_ids ?? [])]
}

function getOrganizationConnections(
  organizationData: OrganizationDomain.OrganizationSummaryGetResponse
): ConnectionDomain.ConnectionGetResponse[] {
  return [...(organizationData.connections ?? [])]
}

function getOrganizationConnectionSlots(
  organizationData: OrganizationDomain.OrganizationSummaryGetResponse
): ConnectionSlot[] {
  const connectionIds = getOrganizationConnectionIds(organizationData)
  const existingConnections = getOrganizationConnections(organizationData)

  if (connectionIds.length === 0) {
    return existingConnections.map(connection => ({
      id: connection.id,
      connection
    }))
  }

  const connectionsById = new Map<
    string,
    ConnectionDomain.ConnectionGetResponse
  >(existingConnections.map(connection => [connection.id, connection]))
  const unindexedConnections = existingConnections.filter(
    connection => !connectionIds.includes(connection.id)
  )

  if (unindexedConnections.length > 0) {
    throw new Error(
      'Cannot update missing connection because existing connection ordering is inconsistent'
    )
  }

  return connectionIds.map(connectionId => ({
    id: connectionId,
    connection: connectionsById.get(connectionId)
  }))
}

/**
 * Chooses the payload index the newly created connection must occupy.
 *
 * The backend resolves a payload entry to an existing connection by the `id` the
 * entry carries, falling back to `connection_ids[index]` when the entry has no id
 * the organization already references. Preserved connections therefore travel
 * with their ids and are position-independent; the new connection has no id yet,
 * so its position decides what the backend does with it:
 *
 *  - an orphaned slot (the record its id named is gone) becomes a create;
 *  - a position past the end of `connection_ids` becomes a create;
 *  - a slot holding a live connection would overwrite that connection, so it is
 *    only used for a duplicate-type slot the organization should not have had.
 *
 * Returns undefined when every slot holds a live connection of a distinct type,
 * because the organization update contract caps an organization at two
 * connections and none of them can be given up.
 */
function resolveTargetSlotIndex(
  connectionSlots: ConnectionSlot[]
): number | undefined {
  const firstOrphanSlotIndex = connectionSlots.findIndex(
    slot => slot.id && !slot.connection
  )

  if (firstOrphanSlotIndex !== -1) {
    return firstOrphanSlotIndex
  }

  if (connectionSlots.length < 2) {
    return connectionSlots.length
  }

  const seenTypes = new Set<string>()
  const duplicateSlotIndex = connectionSlots.findIndex(slot => {
    const connectionType = slot.connection?.type

    if (!connectionType) {
      return false
    }

    if (seenTypes.has(connectionType)) {
      return true
    }

    seenTypes.add(connectionType)
    return false
  })

  return duplicateSlotIndex === -1 ? undefined : duplicateSlotIndex
}

/**
 * Builds a multi-connection organization update payload for scenarios where a
 * section-specific connection is missing and must be created.
 *
 * Connections that are not being replaced are carried through unchanged, in slot
 * order, so repairing one connection never drops another. See
 * resolveTargetSlotIndex for where the new connection is placed and why.
 *
 * Organizations can reference more than one connection record that no longer
 * exists — every connection deleted out from under them, say — so any orphaned
 * slot is a candidate. Once the first is claimed the remaining orphaned
 * references are dropped from the payload rather than carried forward; they name
 * nothing, and keeping them would only re-flag the organization as broken.
 */
export function buildConnectionsUpdatePayloadForMissingConnection({
  organizationData,
  targetType,
  targetConnection
}: BuildPayloadOptions): ConnectionDomain.ConnectionUpdateData[] {
  const connectionSlots = getOrganizationConnectionSlots(organizationData)
  const existingTargetConnection = connectionSlots.find(
    slot => slot.connection?.type === targetType
  )

  if (existingTargetConnection) {
    throw new Error(
      `Cannot create missing ${targetType} connection because it already exists`
    )
  }

  const targetSlotIndex = resolveTargetSlotIndex(connectionSlots)

  if (targetSlotIndex === undefined) {
    throw new Error(
      `Cannot add missing ${targetType} connection because the organization already has the maximum number of connection slots`
    )
  }

  const preservedConnections = connectionSlots.flatMap((slot, index) =>
    slot.connection && index !== targetSlotIndex ? [slot.connection] : []
  )

  const payload: ConnectionDomain.ConnectionUpdateData[] = []
  let preservedIndex = 0

  for (let index = 0; index <= preservedConnections.length; index += 1) {
    if (index === targetSlotIndex) {
      payload.push(targetConnection)
      continue
    }

    const preservedConnection = preservedConnections[preservedIndex]
    preservedIndex += 1

    if (!preservedConnection) {
      throw new Error(
        `Cannot preserve connection slot ${index} while creating missing ${targetType} connection`
      )
    }

    payload.push(toConnectionUpdateData(preservedConnection))
  }

  return payload
}
