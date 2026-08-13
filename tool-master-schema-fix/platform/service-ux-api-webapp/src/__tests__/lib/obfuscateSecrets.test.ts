import { describe, expect, test } from 'vitest'
import { obfuscateSecrets } from '@/src/lib/obfuscateSecrets'

describe('obfuscateSecrets', () => {
  test('redacts known sensitive keys recursively', () => {
    const input = {
      microsoft: {
        clientSecret: 'secret-1'
      },
      session: {
        secret: 'secret-2'
      },
      sendGrid: {
        apiKey: 'secret-3'
      },
      apiWebappKey: 'super-long-webapp-key',
      launchDarkly: {
        sdkKey: 'secret-4'
      },
      tracing: {
        otelEndpoint: 'http://otel:4317'
      }
    }

    const output = obfuscateSecrets(input)

    expect(output.microsoft.clientSecret).toBe('se******')
    expect(output.session.secret).toBe('se******')
    expect(output.sendGrid.apiKey).toBe('se******')
    expect(output.apiWebappKey).toBe('super****************')
    expect(output.launchDarkly.sdkKey).toBe('se******')
    expect(output.tracing.otelEndpoint).toBe('http://otel:4317')
  })

  test('does not mutate input object', () => {
    const input = {
      nested: {
        token: 'abc'
      }
    }

    const output = obfuscateSecrets(input)

    expect(input.nested.token).toBe('abc')
    expect(output.nested.token).toBe('a**')
    expect(output).not.toBe(input)
  })

  test('coerces non-sensitive values to string and masks sensitive values', () => {
    const output = obfuscateSecrets({
      count: 123,
      enabled: true,
      session: {
        secret: 12345
      }
    })

    expect(output.count).toBe('123')
    expect(output.enabled).toBe('true')
    expect(output.session.secret).toBe('1****')
  })
})
