import { describe, expect, it } from 'vitest'
import { isSaveDisabled } from '@/web/components/SecretForm'

/**
 * Unit tests for Save button disabled-state rules.
 */
describe('isSaveDisabled', () => {
  it('disables save while request is in progress', () => {
    expect(
      isSaveDisabled({
        isSaving: true,
        name: 'demo.secret',
        isDeleteConfirmVisible: false
      })
    ).toBe(true)
  })

  it('disables save when name is empty or whitespace', () => {
    expect(
      isSaveDisabled({
        isSaving: false,
        name: '',
        isDeleteConfirmVisible: false
      })
    ).toBe(true)

    expect(
      isSaveDisabled({
        isSaving: false,
        name: '   ',
        isDeleteConfirmVisible: false
      })
    ).toBe(true)
  })

  it('disables save while delete confirmation is visible', () => {
    expect(
      isSaveDisabled({
        isSaving: false,
        name: 'demo.secret',
        isDeleteConfirmVisible: true
      })
    ).toBe(true)
  })

  it('keeps save enabled when only value is empty', () => {
    expect(
      isSaveDisabled({
        isSaving: false,
        name: 'demo.secret',
        isDeleteConfirmVisible: false
      })
    ).toBe(false)
  })
})
