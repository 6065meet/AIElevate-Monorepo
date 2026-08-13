import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FileSecretRepository } from '@/api/repositories/FileSecretRepository'

/**
 * Test fixture holding repository instance and backing file path.
 */
type RepoFixture = {
  repository: FileSecretRepository
  dataFilePath: string
  tempDirPath: string
}

/**
 * Creates an isolated file-backed repository fixture.
 */
async function createFixture(): Promise<RepoFixture> {
  const tempDirPath = await fs.mkdtemp(path.join(os.tmpdir(), 'localakv-repo-'))
  const dataFilePath = path.join(tempDirPath, 'secrets.json')

  return {
    repository: new FileSecretRepository(dataFilePath),
    dataFilePath,
    tempDirPath
  }
}

/**
 * File-backed repository behavior tests.
 */
describe('FileSecretRepository', () => {
  let fixture: RepoFixture

  /**
   * Creates a fresh repository fixture before each test.
   */
  beforeEach(async () => {
    fixture = await createFixture()
  })

  /**
   * Cleans up temporary files after each test.
   */
  afterEach(async () => {
    await fs.rm(fixture.tempDirPath, { recursive: true, force: true })
  })

  /**
   * Verifies upsert persists a secret and list hides secret values.
   */
  it('persists a secret and returns metadata-only list entries', async () => {
    await fixture.repository.upsert({
      name: 'demo.key',
      value: 'abc123'
    })

    const fromGet = await fixture.repository.getByName('demo.key')
    const list = await fixture.repository.list()

    expect(fromGet?.value).toBe('abc123')
    expect(list).toHaveLength(1)
    expect(list[0]?.name).toBe('demo.key')
    expect(list[0]).not.toHaveProperty('value')
  })

  /**
   * Verifies update keeps createdAt while changing value and updatedAt.
   */
  it('preserves createdAt and updates updatedAt on upsert overwrite', async () => {
    const first = await fixture.repository.upsert({
      name: 'demo.key',
      value: 'v1'
    })

    await new Promise(resolve => setTimeout(resolve, 5))

    const second = await fixture.repository.upsert({
      name: 'demo.key',
      value: 'v2'
    })

    expect(second.createdAt).toBe(first.createdAt)
    expect(second.updatedAt > first.updatedAt).toBe(true)
    expect(second.value).toBe('v2')
  })

  /**
   * Verifies list supports prefix and search filtering.
   */
  it('filters list by prefix and search', async () => {
    await fixture.repository.upsert({
      name: 'connection-secret-key',
      value: 'a'
    })
    await fixture.repository.upsert({
      name: 'microsoft-client-id',
      value: 'b'
    })

    const byPrefix = await fixture.repository.list({ prefix: 'connection' })
    const bySearch = await fixture.repository.list({ search: 'client' })

    expect(byPrefix.map(item => item.name)).toEqual(['connection-secret-key'])
    expect(bySearch.map(item => item.name)).toEqual(['microsoft-client-id'])
  })

  /**
   * Verifies deleteByName returns true only when a secret existed.
   */
  it('returns delete status based on secret existence', async () => {
    await fixture.repository.upsert({
      name: 'demo.key',
      value: 'to-delete'
    })

    const deletedExisting = await fixture.repository.deleteByName('demo.key')
    const deletedMissing = await fixture.repository.deleteByName('demo.key')

    expect(deletedExisting).toBe(true)
    expect(deletedMissing).toBe(false)
  })

  /**
   * Verifies clearAll removes persisted file and repository restarts empty.
   */
  it('clears all secrets by removing the backing file', async () => {
    await fixture.repository.upsert({
      name: 'demo.key',
      value: 'to-clear'
    })

    await fs.access(fixture.dataFilePath)

    await fixture.repository.clearAll()

    await expect(fs.access(fixture.dataFilePath)).rejects.toBeTruthy()

    const listAfterClear = await fixture.repository.list()

    expect(listAfterClear).toEqual([])
    await expect(fs.access(fixture.dataFilePath)).resolves.toBeUndefined()
  })
})
