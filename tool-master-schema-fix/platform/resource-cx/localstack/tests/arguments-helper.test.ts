import { describe, expect, it } from 'vitest'
import {
  ArgumentsHelper,
  MissingRequiredArgumentsError
} from '../src/libs/helpers/ArgumentsHelper'

describe('ArgumentsHelper', () => {
  it('parses env and preset from an explicit CLI arg list', () => {
    const helper = new ArgumentsHelper()

    expect(
      helper.parse([
        '--preset',
        'onboarding',
        '--env=test',
        '--customer',
        'wacocardi'
      ])
    ).toEqual({
      env: 'test',
      customer: 'wacocardi',
      preset: 'onboarding'
    })
  })

  it('defaults customer only when explicit CLI args are omitted', () => {
    const helper = new ArgumentsHelper()

    expect(helper.parse(['--preset', 'default', '--env', 'dev'])).toEqual({
      env: 'dev',
      customer: 'ailevate',
      preset: 'default'
    })
  })

  it('requires preset and env arguments', () => {
    const helper = new ArgumentsHelper()

    expect(() => helper.parse([])).toThrow(MissingRequiredArgumentsError)
    expect(() => helper.parse([])).toThrow(
      'Missing required localstack argument(s): --preset, --env.'
    )
  })
})
