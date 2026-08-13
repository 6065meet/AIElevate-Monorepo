import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  loadEcosystemDefinition,
  loadSelectedEcosystemDefinition,
  readEcosystemConfigContent,
  tryLoadEcosystemDefinition
} from '../src/utils/ecosystemDefinition'

async function createEcosystemConfigFile(content: string): Promise<string> {
  const tempRoot = await mkdtemp(path.join(tmpdir(), 'ecosystem-definition-'))
  const ecosystemPath = path.join(tempRoot, 'ecosystem.config.js')

  await writeFile(ecosystemPath, content, 'utf-8')

  return ecosystemPath
}

describe('ecosystem definition utilities', () => {
  it('reads ecosystem config content when the file exists', async () => {
    const ecosystemPath = await createEcosystemConfigFile(
      '/**\n * Preset/Env: default/dev\n */\nmodule.exports = { apps: [] }\n'
    )

    try {
      expect(readEcosystemConfigContent(ecosystemPath)).toContain(
        'Preset/Env: default/dev'
      )
    } finally {
      await rm(path.dirname(ecosystemPath), { recursive: true, force: true })
    }
  })

  it('loads apps and optional ports metadata from the generated ecosystem config', async () => {
    const ecosystemPath = await createEcosystemConfigFile(
      'module.exports = { apps: [{ name: "ai-data", env: { PORT: "8002" } }], ports: { "ai-data": { port: "8002" } } }\n'
    )

    try {
      expect(loadEcosystemDefinition(ecosystemPath)).toEqual({
        apps: [{ name: 'ai-data', env: { PORT: '8002' } }],
        ports: { 'ai-data': { port: '8002' } }
      })
    } finally {
      await rm(path.dirname(ecosystemPath), { recursive: true, force: true })
    }
  })

  it('filters the loaded ecosystem definition to the selected app subset', async () => {
    const ecosystemPath = await createEcosystemConfigFile(
      'module.exports = { apps: [{ name: "ai-data", env: { PORT: "8002" } }, { name: "redis", env: { REDIS_PORT: "6379" } }], ports: { "ai-data": { port: "8002" }, redis: { port: "6379" } } }\n'
    )

    try {
      expect(loadSelectedEcosystemDefinition(['redis'], ecosystemPath)).toEqual(
        {
          apps: [{ name: 'redis', env: { REDIS_PORT: '6379' } }],
          ports: { redis: { port: '6379' } }
        }
      )
    } finally {
      await rm(path.dirname(ecosystemPath), { recursive: true, force: true })
    }
  })

  it('returns undefined for the safe loader when the ecosystem file is missing', () => {
    expect(
      tryLoadEcosystemDefinition('/tmp/definitely-missing-ecosystem.config.js')
    ).toBeUndefined()
  })
})
