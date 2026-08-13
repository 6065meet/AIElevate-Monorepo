import { describe, expect, it } from 'vitest'
import { resolveLogAppNames } from '../src/utils/logSelection'

describe('log selection helpers', () => {
  const apps = [
    { name: 'ai-data' },
    { name: 'ai-workflow-1' },
    { name: 'ai-workflow-2' },
    { name: 'localakv' },
    { name: 'ollama-local' }
  ]

  it('returns undefined when no app is requested', () => {
    expect(resolveLogAppNames(apps)).toBeUndefined()
  })

  it('accepts generated PM2 app names', () => {
    expect(resolveLogAppNames(apps, 'ai-data')).toEqual(['ai-data'])
  })

  it('maps full service names to shortened PM2 app names', () => {
    expect(resolveLogAppNames(apps, 'service-ai-data')).toEqual(['ai-data'])
  })

  it('maps full service names to replica PM2 app names', () => {
    expect(resolveLogAppNames(apps, 'service-ai-workflow')).toEqual([
      'ai-workflow-1',
      'ai-workflow-2'
    ])
  })

  it('maps infrastructure aliases to PM2 app names', () => {
    expect(resolveLogAppNames(apps, 'ollama')).toEqual(['ollama-local'])
  })

  it('throws with available app names for unknown selections', () => {
    expect(() => resolveLogAppNames(apps, 'missing')).toThrow('Available apps')
  })
})
