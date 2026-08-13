import { cva } from 'class-variance-authority'
import { observer } from 'mobx-react-lite'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useStores } from '@/web/hooks/useStores'

/**
 * Reusable button variant class builder.
 */
const buttonClass = cva('btn', {
  variants: {
    tone: {
      primary: 'btn-primary',
      danger: 'btn-danger',
      neutral: 'btn-neutral'
    }
  },
  defaultVariants: {
    tone: 'neutral'
  }
})

/**
 * Props for the secret create/edit form.
 */
type Props = {
  initialName?: string
  initialValue?: string
  isSaving: boolean
  onSave: (payload: { name: string; value: string }) => Promise<void>
  onDelete?: (name: string) => Promise<void>
  onBack?: () => void
}

/**
 * Returns whether Save action should be disabled.
 */
export function isSaveDisabled(params: {
  isSaving: boolean
  name: string
  isDeleteConfirmVisible: boolean
}) {
  return (
    params.isSaving ||
    params.name.trim().length === 0 ||
    params.isDeleteConfirmVisible
  )
}

/**
 * Form component for creating or editing a secret.
 */
export const SecretForm = observer(function SecretForm({
  initialName,
  initialValue,
  isSaving,
  onSave,
  onDelete,
  onBack
}: Props) {
  const [name, setName] = useState(initialName || '')
  const [value, setValue] = useState(initialValue || '')
  const [isDeleteConfirmVisible, setIsDeleteConfirmVisible] = useState(false)

  const { toastStore } = useStores()

  /** Live refs so the keyboard shortcut reads current form state. */
  const nameRef = useRef(name)
  nameRef.current = name
  const valueRef = useRef(value)
  valueRef.current = value
  const isSavingRef = useRef(isSaving)
  isSavingRef.current = isSaving
  const isDeleteConfirmRef = useRef(isDeleteConfirmVisible)
  isDeleteConfirmRef.current = isDeleteConfirmVisible

  /**
   * Submits form values to the save callback and shows a toast on success.
   */
  const handleSave = useCallback(async () => {
    const currentName = nameRef.current
    const currentValue = valueRef.current

    await onSave({
      name: currentName,
      value: currentValue
    })

    toastStore.show(
      initialName
        ? `Secret "${currentName}" updated.`
        : `Secret "${currentName}" created.`
    )
  }, [onSave, initialName, toastStore])

  /**
   * Starts the delete confirmation flow.
   */
  const handleDeleteIntent = () => {
    setIsDeleteConfirmVisible(true)
  }

  /**
   * Cancels the delete confirmation flow.
   */
  const handleDeleteCancel = () => {
    setIsDeleteConfirmVisible(false)
  }

  /**
   * Executes secret deletion after explicit confirmation.
   */
  const handleDeleteConfirm = async () => {
    if (!onDelete) {
      return
    }

    await onDelete(name)
  }

  /**
   * Handles Ctrl+Enter / Cmd+Enter keyboard shortcut to save.
   * Uses refs to avoid stale closures on form state.
   */
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault()

        if (
          isSaveDisabled({
            isSaving: isSavingRef.current,
            name: nameRef.current,
            isDeleteConfirmVisible: isDeleteConfirmRef.current
          })
        ) {
          return
        }

        handleSave()
      }
    },
    [handleSave]
  )

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [handleKeyDown])

  return (
    <section className="panel" data-attr-name="SecretForm">
      <div className="form-header">
        <h2>{initialName ? 'Edit Secret' : 'Create Secret'}</h2>
        <p className="muted">
          {initialName
            ? 'Update the secret value.'
            : 'Use a stable name so test fixtures remain predictable.'}
        </p>
      </div>

      <div className="form-grid">
        <label htmlFor="name">Secret name</label>
        <input
          id="name"
          value={name}
          disabled={Boolean(initialName)}
          onChange={event => setName(event.target.value)}
        />

        <label htmlFor="value">Value</label>
        <textarea
          id="value"
          rows={8}
          value={value}
          onChange={event => setValue(event.target.value)}
        />
      </div>

      <div className="form-footer">
        <div className="footer-left">
          {onBack ? (
            <button
              type="button"
              className={buttonClass({ tone: 'neutral' })}
              onClick={onBack}
              disabled={isSaving}
            >
              Back to secrets
            </button>
          ) : null}
        </div>

        <div className="footer-right">
          <button
            type="button"
            className={buttonClass({ tone: 'primary' })}
            onClick={handleSave}
            disabled={isSaveDisabled({
              isSaving,
              name,
              isDeleteConfirmVisible
            })}
          >
            {isSaving ? 'Saving...' : 'Save'}
          </button>

          {onDelete ? (
            isDeleteConfirmVisible ? (
              <div
                className="confirm-row"
                role="alertdialog"
                aria-live="assertive"
              >
                <p className="error">Delete secret `{name}` permanently?</p>
                <button
                  type="button"
                  className={buttonClass({ tone: 'danger' })}
                  onClick={handleDeleteConfirm}
                  disabled={isSaving}
                >
                  Confirm Delete
                </button>
                <button
                  type="button"
                  className={buttonClass({ tone: 'neutral' })}
                  onClick={handleDeleteCancel}
                  disabled={isSaving}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                className={buttonClass({ tone: 'danger' })}
                onClick={handleDeleteIntent}
                disabled={isSaving}
              >
                Delete
              </button>
            )
          ) : null}
        </div>
      </div>
    </section>
  )
})
