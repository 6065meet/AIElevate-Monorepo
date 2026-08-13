/**
 * MANUAL end-to-end reproduction of the orphan-connection cleanup bug, run
 * against a REAL Elasticsearch (Docker). It drives the ACTUAL cron handler
 * (unmodified) through a thin ES-backed data adapter, seeded to the exact state
 * that occurs while an organization is being created (its connection is written
 * before / independently of the org that references it).
 *
 * It is skipped unless REPRO_ES_URL is set, so it never runs in CI.
 *
 *   # 1. start a matching Elasticsearch (same image as localstack)
 *   docker run -d --name repro-es -p 9200:9200 \
 *     -e discovery.type=single-node -e xpack.security.enabled=true \
 *     -e xpack.security.http.ssl.enabled=false \
 *     -e ELASTIC_PASSWORD=elastic_password -e ES_JAVA_OPTS="-Xms1g -Xmx1g" \
 *     docker.elastic.co/elasticsearch/elasticsearch:9.1.4
 *
 *   # 2. run against the fix (this branch) -> ALL PASS
 *   REPRO_ES_URL=http://localhost:9200 \
 *     npx vitest run src/config/cronJobs/__tests__/cleanupOrphanConnectionsHandler.repro.test.ts
 *
 *   # 3. run against main (old cron) -> "create race" & "org missing" FAIL
 *   #    (the connection is deleted = bug reproduced); "genuine orphan" still passes
 *   git checkout main -- src/config/cronJobs/cleanupOrphanConnectionsHandler.ts
 *   REPRO_ES_URL=http://localhost:9200 npx vitest run ...same file...
 *   git checkout HEAD -- src/config/cronJobs/cleanupOrphanConnectionsHandler.ts
 */
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createCleanupOrphanConnectionsHandler } from '@/src/config/cronJobs/cleanupOrphanConnectionsHandler'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'

const ES_URL = process.env.REPRO_ES_URL ?? ''
const ES_AUTH =
  'Basic ' +
  Buffer.from(
    `${process.env.REPRO_ES_USER ?? 'elastic'}:${process.env.REPRO_ES_PASSWORD ?? 'elastic_password'}`
  ).toString('base64')

const CONNECTIONS = 'connections'
const ORGANIZATIONS = 'organizations'

const HOUR = 60 * 60 * 1000
const iso = (msAgo: number) => new Date(Date.now() - msAgo).toISOString()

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
  const json = text ? JSON.parse(text) : {}
  // Fail loudly rather than let the handler silently see "no hits".
  if (!res.ok && !(path.endsWith('_doc') || path.includes('/_doc/'))) {
    throw new Error(
      `ES ${method} ${path} -> ${res.status}: ${text.slice(0, 300)}`
    )
  }
  return json
}

// Minimal DataService that maps the two methods the cron uses onto raw ES.
const dataService = {
  async searchRawDocuments(index: string, query: unknown) {
    return es('POST', `/${index}/_search`, query)
  },
  async bulkDeleteDocuments(index: string, payload: { doc_ids: string[] }) {
    const ids = payload.doc_ids ?? []
    if (ids.length === 0) return { deleted: 0, errors: [] }
    const nd = ids
      .map(id => `${JSON.stringify({ delete: { _index: index, _id: id } })}\n`)
      .join('')
    const body = await es('POST', `/_bulk?refresh=true`, nd, true)
    let deleted = 0
    const errors: Array<{ doc_id: string; error: string }> = []
    for (const item of body.items ?? []) {
      const r = item.delete ?? {}
      if (r.error)
        errors.push({ doc_id: r._id, error: r.error.type ?? 'error' })
      else if (r.result === 'deleted') deleted += 1
    }
    return { deleted, errors }
  }
}

const logs: Array<{ level: string; message: string; metadata?: unknown }> = []
const logger = {
  info: (e: { message: string; metadata?: unknown }) =>
    logs.push({ level: 'info', ...e }),
  warn: (e: { message: string; metadata?: unknown }) =>
    logs.push({ level: 'warn', ...e }),
  error: (e: { message: string; metadata?: unknown }) =>
    logs.push({ level: 'error', ...e })
}

const environment = {
  getEnvironment: () => ({
    logger,
    dataService,
    appConfigEntity: { getEsIndex: (name: string) => name }
  })
} as unknown as EnvironmentContainer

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

const seedConnection = (id: string, createdMsAgo: number, type = 'api') =>
  es('PUT', `/${CONNECTIONS}/_doc/${id}?refresh=true`, {
    id,
    type,
    created_at: iso(createdMsAgo),
    updated_at: iso(createdMsAgo)
  })

const seedOrg = (id: string, connectionIds: string[]) =>
  es('PUT', `/${ORGANIZATIONS}/_doc/${id}?refresh=true`, {
    connection_id: connectionIds[0],
    connection_ids: connectionIds
  })

const connectionExists = async (id: string) => {
  const doc = await es('GET', `/${CONNECTIONS}/_doc/${id}`)
  return doc.found === true
}

async function runCron() {
  logs.length = 0
  await createCleanupOrphanConnectionsHandler(environment)()
}

describe.skipIf(!ES_URL)(
  'cleanupOrphanConnectionsHandler — real-ES reproduction',
  () => {
    beforeEach(resetIndices)
    afterAll(() =>
      es('DELETE', `/${CONNECTIONS},${ORGANIZATIONS}?ignore_unavailable=true`)
    )

    it('CREATE RACE: a just-created connection not yet referenced by its org is deleted by the OLD cron; the fix (grace period) keeps it', async () => {
      // A healthy referenced connection keeps referencedCount > 0 (so this is
      // not the empty-scan case) — this is purely the create-before-org window.
      await seedConnection('keep-1', 48 * HOUR, 'sql')
      await seedOrg('org-1', ['keep-1'])
      await seedConnection('new-conn', 0.02 * HOUR) // created seconds ago

      await runCron()

      // Fixed behavior. On main this assertion FAILS (new-conn was deleted).
      expect(await connectionExists('new-conn')).toBe(true)
      expect(await connectionExists('keep-1')).toBe(true)
    })

    it('ORG MISSING: with no referencing orgs, the OLD cron deletes the connection; the fix (empty-set circuit breaker) skips deletion', async () => {
      await seedConnection('new-conn', 48 * HOUR) // even an old one is protected here

      await runCron()

      // Fixed behavior. On main this FAILS (deleted because referencedCount == 0).
      expect(await connectionExists('new-conn')).toBe(true)
    })

    it('CONTROL: a genuinely-orphaned, old connection is still deleted by the fixed cron (the fix is surgical, not "never delete")', async () => {
      await seedConnection('keep-1', 48 * HOUR, 'sql')
      await seedOrg('org-1', ['keep-1']) // references exist, breaker not tripped
      await seedConnection('genuine-orphan', 72 * HOUR) // old + unreferenced

      await runCron()

      // Passes on BOTH main and the fix — proves the cron still does its job.
      expect(await connectionExists('genuine-orphan')).toBe(false)
      expect(await connectionExists('keep-1')).toBe(true)
    })
  }
)
