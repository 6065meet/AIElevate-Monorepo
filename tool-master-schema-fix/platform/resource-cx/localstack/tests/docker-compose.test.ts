import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import {
  type CommandExecutor,
  detectRunningComposeFiles,
  extractComposeFilesFromApps
} from '../src/utils/dockerCompose'

describe('docker compose helpers', () => {
  it('persists local Elasticsearch data between stack starts', () => {
    const elasticsearchCompose = readFileSync(
      'src/templates/docker-compose.elasticsearch.yml',
      'utf-8'
    )

    expect(elasticsearchCompose).toContain('es-data:')
    expect(elasticsearchCompose).toContain(
      'name: localstack-elasticsearch-data'
    )
    expect(elasticsearchCompose).toContain('external: true')
    expect(elasticsearchCompose).toContain('/usr/share/elasticsearch/data')
  })

  it('uses the configured Postgres host port in local docker mode', () => {
    const postgresCompose = readFileSync(
      'src/templates/docker-compose.postgresql.yml',
      'utf-8'
    )
    const postgresPortMapping = '$' + '{PG_PORT:-5432}:5432'

    expect(postgresCompose).toContain(postgresPortMapping)
    expect(postgresCompose).not.toContain('"5432:5432"')
  })

  it('runs the Ollama model pull as one deferred shell script', () => {
    const ollamaCompose = readFileSync(
      'src/templates/docker-compose.ollama.yml',
      'utf-8'
    )

    expect(ollamaCompose).toContain('entrypoint: ["/bin/sh", "-c"]')
    expect(ollamaCompose).toContain('command:\n      - |')
    expect(ollamaCompose).toContain('ollama pull "$$OLLAMA_MODEL"')
    expect(ollamaCompose).not.toContain('ollama pull "$OLLAMA_MODEL"')
  })

  it('extracts unique compose files from pm2 app commands', () => {
    const composeFiles = extractComposeFilesFromApps([
      {
        script: 'sh',
        args: [
          '-c',
          'docker compose -f src/templates/docker-compose.elasticsearch.yml up --force-recreate'
        ]
      },
      {
        script: 'sh',
        args: [
          '-c',
          'docker compose -f src/templates/docker-compose.redis.yml up --force-recreate'
        ]
      },
      {
        script: 'sh',
        args: [
          '-c',
          'docker compose -f src/templates/docker-compose.elasticsearch.yml down --remove-orphans'
        ]
      }
    ])

    expect(composeFiles).toEqual([
      'src/templates/docker-compose.elasticsearch.yml',
      'src/templates/docker-compose.redis.yml'
    ])
  })

  it('returns only compose files with running services', async () => {
    const execute = vi
      .fn<CommandExecutor>()
      .mockImplementation(async (_command, args) => {
        const composeFile = args[2]

        if (composeFile === 'src/templates/docker-compose.elasticsearch.yml') {
          return {
            code: 0,
            signal: null,
            stdout: 'elasticsearch\nkibana\n',
            stderr: ''
          }
        }

        return {
          code: 0,
          signal: null,
          stdout: '',
          stderr: ''
        }
      })

    const runningComposeFiles = await detectRunningComposeFiles(
      [
        'src/templates/docker-compose.elasticsearch.yml',
        'src/templates/docker-compose.redis.yml'
      ],
      execute
    )

    expect(runningComposeFiles).toEqual([
      'src/templates/docker-compose.elasticsearch.yml'
    ])
  })

  it('fails when compose inspection cannot complete', async () => {
    const execute = vi.fn<CommandExecutor>().mockResolvedValue({
      code: 1,
      signal: null,
      stdout: '',
      stderr: 'docker daemon unavailable'
    })

    await expect(
      detectRunningComposeFiles(
        ['src/templates/docker-compose.elasticsearch.yml'],
        execute
      )
    ).rejects.toThrow('docker daemon unavailable')
  })
})
