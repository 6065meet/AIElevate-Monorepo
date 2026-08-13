/**
 * MANUAL end-to-end reproduction proving the bug is reachable through the REAL
 * org-creation flow — not a hand-seeded state.
 *
 * It runs the actual `OrganizationsController.createOrganizationWithMultipleConnections`
 * against a real Elasticsearch, and fires the actual cleanup cron in the genuine
 * window the controller opens: the connection document is written first
 * (`ehrConnectionService.createConnection`), then the organization that
 * references it (`dataService.createDocument`). The only "hack" is triggering the
 * cron from the `createConnection` seam, i.e. exactly when a real concurrent cron
 * run could fire.
 *
 * Result on the OLD (deployed) cron: the just-created connection is deleted while
 * the org is still being written, so the finished org ends up with
 * `connection_ids` pointing at a connection that no longer exists — the exact
 * state observed in dev. The fix (this branch) keeps the connection.
 *
 * Skipped unless REPRO_ES_URL is set. See ...repro.test.ts header for the docker
 * one-liner; run the same way.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createCleanupOrphanConnectionsHandler } from '@/src/config/cronJobs/cleanupOrphanConnectionsHandler'
import * as routesHelper from '@/src/lib/routes-helper-functions'
import { TestUtils } from '@/src/lib/tests/TestUtils'

vi.mock('@/src/lib/routes-helper-functions', async () => ({
  ...(await vi.importActual('@/src/lib/routes-helper-functions')),
  validateCreateOrganizationMultipleConnections: vi.fn()
}))

const ES_URL = process.env.REPRO_ES_URL ?? ''
const ES_AUTH =
  'Basic ' +
  Buffer.from(
    `${process.env.REPRO_ES_USER ?? 'elastic'}:${process.env.REPRO_ES_PASSWORD ?? 'elastic_password'}`
  ).toString('base64')

const CONNECTIONS = 'connections'
const ORGANIZATIONS = 'organizations'
const NEW_CONN_ID = 'new-api-conn'

async function es(
  method: string,
  path: string,
  body?: unknown,
  ndjson = false
) {
  const res = await fetch(`${ES_URL}${path}`, {
    method,
    headers: {
      Authorization: ES_AUTH,
      'Content-Type': ndjson ? 'application/x-ndjson' : 'application/json'
    },
    body:
      body === undefined
        ? undefined
        : ndjson
          ? String(body)
          : JSON.stringify(body)
  })
  const text = await res.text()
  return text ? JSON.parse(text) : {}
}

async function esBulkDelete(index: string, ids: string[]) {
  if (ids.length === 0) return { deleted: 0, errors: [] }
  const nd = ids
    .map(id => `${JSON.stringify({ delete: { _index: index, _id: id } })}\n`)
    .join('')
  const body = await es('POST', `/_bulk?refresh=true`, nd, true)
  let deleted = 0
  const errors: Array<{ doc_id: string; error: string }> = []
  for (const item of body.items ?? []) {
    const r = item.delete ?? {}
    if (r.error) errors.push({ doc_id: r._id, error: r.error.type ?? 'error' })
    else if (r.result === 'deleted') deleted += 1
  }
  return { deleted, errors }
}

async function resetIndices() {
  await es('DELETE', `/${CONNECTIONS},${ORGANIZATIONS}?ignore_unavailable=true`)
  await es('PUT', `/${CONNECTIONS}`, {
    mappings: {
      properties: {
        id: { type: 'keyword' },
        type: { type: 'keyword' },
        created_at: { type: 'date' },
        updated_at: { type: 'date' }
      }
    }
  })
  await es('PUT', `/${ORGANIZATIONS}`, {
    mappings: {
      properties: {
        connection_id: { type: 'keyword' },
        connection_ids: { type: 'keyword' }
      }
    }
  })
}

const connectionExists = async (id: string) =>
  (await es('GET', `/${CONNECTIONS}/_doc/${id}`)).found === true

const orgData = {
  name: 'Repro Athena Org',
  description: 'created via the real controller flow',
  ehr_vendor_id: 'athena',
  administrators: ['admin@example.com'],
  notes: false,
  connections: [{ type: 'api', name: 'athena-api' }]
}

describe.skipIf(!ES_URL)(
  'cleanupOrphanConnectionsHandler — reproduction via the real create-org flow',
  () => {
    const te = TestUtils.createTestEnvironment()

    beforeEach(async () => {
      te.mockClear()
      await resetIndices()

      // Point the environment's ES-touching seams at the real Elasticsearch.
      te.spies.appConfigEntity
        .spyFor('getEsIndex')
        .mockImplementation((name: string) => name)
      te.spies.dataService
        .spyFor('searchRawDocuments')
        .mockImplementation((index: string, query: unknown) =>
          es('POST', `/${index}/_search`, query)
        )
      te.spies.dataService
        .spyFor('bulkDeleteDocuments')
        .mockImplementation((index: string, payload: { doc_ids: string[] }) =>
          esBulkDelete(index, payload.doc_ids)
        )
      te.spies.dataService
        .spyFor('createDocument')
        .mockImplementation(async (index: string, doc: unknown) => {
          const r = await es('POST', `/${index}/_doc?refresh=true`, doc)
          return { doc_id: r._id }
        })
      te.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValue([{ id: 'athena', name: 'Athena' }])

      // The real controller writes the connection here, THEN the org. Fire the
      // cron in that exact window — as a concurrent cron run would.
      te.spies.ehrConnectionService
        .spyFor('createConnection')
        .mockImplementation(async (connectionData: { type: string }) => {
          await es('PUT', `/${CONNECTIONS}/_doc/${NEW_CONN_ID}?refresh=true`, {
            id: NEW_CONN_ID,
            type: connectionData.type,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          })
          await createCleanupOrphanConnectionsHandler(te)()
          return { id: NEW_CONN_ID }
        })

      vi.mocked(
        routesHelper.validateCreateOrganizationMultipleConnections
      ).mockResolvedValue(orgData as never)
    })

    it('the org is created referencing the new connection; the OLD cron deletes that connection mid-create (org left with a dangling connection_id — the dev symptom); the fix keeps it', async () => {
      // Another org already exists (referencedCount > 0) — the realistic state
      // when a new org is created. This makes it the create-race, not empty-scan.
      await es('PUT', `/${CONNECTIONS}/_doc/keep-1?refresh=true`, {
        id: 'keep-1',
        type: 'sql',
        created_at: new Date(Date.now() - 48 * 3600 * 1000).toISOString()
      })
      await es('PUT', `/${ORGANIZATIONS}/_doc/org-keep?refresh=true`, {
        connection_id: 'keep-1',
        connection_ids: ['keep-1']
      })

      const response =
        await te.organizationsController.createOrganizationWithMultipleConnections(
          orgData as never
        )

      // The organization really was created, referencing the new connection.
      expect(response.connection_ids).toEqual([NEW_CONN_ID])
      const orgDoc = await es('GET', `/${ORGANIZATIONS}/_doc/${response.id}`)
      expect(orgDoc._source.connection_ids).toEqual([NEW_CONN_ID])

      // On main this FAILS: the cron deleted the connection during the create
      // window, so the finished org references a connection that no longer
      // exists — connection_ids present, connection gone. The fix keeps it.
      expect(await connectionExists(NEW_CONN_ID)).toBe(true)
    })
  }
)
