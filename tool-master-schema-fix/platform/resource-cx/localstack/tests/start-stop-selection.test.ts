import { describe, expect, it } from 'vitest'
import { parseOnlySelection } from '../src/utils/ecosystemSelection'
import {
  buildSelectedPm2DeleteArgs,
  buildStopArgs,
  shouldRetainElasticState,
  validateSelectedAppNamesWhenAvailable
} from '../src/utils/stackStop'

describe('selected service start/stop safety', () => {
  it('starts selected services by stopping only those PM2 apps', () => {
    expect(
      buildStopArgs({
        selectedAppNames: ['ai-feature-flag'],
        retainElasticState: false
      })
    ).toEqual(['run', 'stack:stop', '--', '--only', 'ai-feature-flag'])
  })

  it('does not combine selected service startup with elastic retention flags', () => {
    expect(
      buildStopArgs({
        selectedAppNames: ['ai-data', 'ai-workflow'],
        retainElasticState: true
      })
    ).toEqual(['run', 'stack:stop', '--', '--only', 'ai-data,ai-workflow'])
  })

  it('keeps full-stack retain behavior unchanged', () => {
    expect(
      buildStopArgs({
        selectedAppNames: undefined,
        retainElasticState: true
      })
    ).toEqual(['run', 'stack:stop', '--', '--retain-elastic-state'])
  })

  it('parses selected service stops independently from elastic retention', () => {
    expect(parseOnlySelection(['--only', 'ai-data,ai-workflow'])).toMatchObject(
      { selectedAppNames: ['ai-data', 'ai-workflow'] }
    )
    expect(parseOnlySelection(['--only=ai-feature-flag'])).toMatchObject({
      selectedAppNames: ['ai-feature-flag']
    })
    expect(shouldRetainElasticState(['--only=ai-feature-flag'])).toBe(false)
  })

  it('deletes selected PM2 apps one at a time so missing apps do not block running apps', () => {
    expect(buildSelectedPm2DeleteArgs(['localakv', 'ai-feature-flag'])).toEqual(
      [
        ['delete', 'localakv'],
        ['delete', 'ai-feature-flag']
      ]
    )
  })

  it('rejects unknown app names when the generated ecosystem config is available', () => {
    const ecosystemDefinition = {
      apps: [{ name: 'ai-feature-flag' }, { name: 'ai-data' }]
    }

    expect(
      validateSelectedAppNamesWhenAvailable(ecosystemDefinition, [
        'ai-feature-flag'
      ])
    ).toBe(true)
    expect(() =>
      validateSelectedAppNamesWhenAvailable(ecosystemDefinition, ['ai-typo'])
    ).toThrow('Unknown app name(s) for --only: ai-typo')
  })

  it('skips validation instead of failing when no ecosystem config has been generated', () => {
    expect(
      validateSelectedAppNamesWhenAvailable(undefined, ['ai-feature-flag'])
    ).toBe(false)
  })
})
