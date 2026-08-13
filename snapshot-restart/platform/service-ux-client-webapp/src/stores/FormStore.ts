import { action, computed, makeObservable, observable } from 'mobx'
import type { z } from 'zod'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'
import { focusOnFirstInvalidControl } from '@/src/utils/focusFieldValidation'
import type { FieldLabelMap } from '@/src/utils/validation/zodErrorTranslation'
import { translateValidationErrors } from '@/src/utils/validation/zodErrorTranslation'
import {
  getAllErrors,
  type ValidationError,
  zodIsRequired
} from '@/src/utils/validation/zodHelpers'

// Re-export FieldLabelMap for convenience
export type { FieldLabelMap } from '@/src/utils/validation/zodErrorTranslation'

/**
 * Options for configuring a FormStore instance
 */
export interface FormStoreOptions<
  TSchema extends z.ZodRawShape = z.ZodRawShape,
  TFormState extends Record<string, unknown> = Record<string, unknown>
> {
  schema: z.ZodObject<TSchema>
  initialState: TFormState
  fieldLabels?: FieldLabelMap
  focusOnValidationFailure?: boolean
}

/**
 * Generic form validator store using Zod schemas
 * Handles form state, validation, and error management with MobX observables
 *
 * Validation occurs only when validateAll() is called (typically on save).
 * Field errors are cleared automatically when setValue() is called.
 *
 * **Translation Support:**
 * Translation keys follow the pattern:
 * - Field-specific: `validation.{fieldName}.{errorCode}`
 * - Common fallback: `validation.common.{errorCode}`
 * - Ultimate fallback: Original Zod error message
 *
 * **Field Label Translation:**
 * Common validation messages can use a `{{field}}` token that will be replaced with a
 * translated field label. Pass a `fieldLabels` map in options to configure default
 * labels for all validations. Labels can also be overridden per-validation by passing them
 * to `validateAll()`.
 * See FIELD_LABEL_TRANSLATION.md for detailed usage examples.
 *
 * @template TSchema - The Zod schema shape (ZodRawShape)
 * @template TFormState - The shape of the form data (inferred from Zod schema)
 * @template TFormField - Union type of all field names (keyof TSchema & string)
 *
 * @example
 * ```typescript
 * const form = new FormStore(rootStore, {
 *   schema: MyFormSchema,
 *   initialState: { name: '', email: '' },
 *   fieldLabels: { name: 'common.labels.name', email: 'common.labels.email' }
 * })
 *
 * // Use in store
 * form.getValue('name') // Type-safe!
 * form.setValue('name', 'John') // Clears any existing error
 * form.validateAll() // Validate with default field labels from options
 * form.isInvalid('email') // Check for errors
 * ```
 */
export class FormStore<
  TSchema extends z.ZodRawShape = z.ZodRawShape,
  TFormState extends Record<string, unknown> = Record<string, unknown>,
  TFormField extends keyof TSchema & string = keyof TSchema & string
> extends BaseStore<FormStoreOptions<TSchema, TFormState>> {
  @observable private $form: TFormState
  @observable private $errors: Partial<Record<TFormField, string | null>> = {}
  private $initialState: TFormState
  private readonly $validationScopeId: string

  /**
   * Constructs a new FormStore instance
   */
  constructor(
    rootStore: RootStore,
    options: FormStoreOptions<TSchema, TFormState>
  ) {
    super(rootStore, options)

    this.$form = { ...options.initialState }
    this.$initialState = { ...options.initialState }
    this.$validationScopeId = this._createValidationScopeId()

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Get value for a specific field
   * Returns the correct type based on the field
   */
  getValue<K extends TFormField>(field: K): TFormState[K] {
    return this.$form[field]
  }

  /**
   * Check if a field is required based on the Zod schema
   */
  isRequired(field: TFormField): boolean {
    return zodIsRequired(this._options.schema, field)
  }

  /**
   * Check if a field has validation errors
   */
  isInvalid(field: TFormField): boolean {
    return this.$errors[field] !== undefined && this.$errors[field] !== null
  }

  /**
   * Get the error message for a specific field
   */
  getErrorMessage(field: TFormField): string | null {
    return this.$errors[field] ?? null
  }

  /**
   * Validate all form fields
   * Returns true if valid, false if there are errors
   *
   * Error messages will be translated using the pattern:
   * - validation.{fieldName}.{errorCode}
   * - validation.common.{errorCode} (fallback)
   *
   * @param fieldLabels - Optional map of field names to translated labels.
   *                      Used to replace {{field}} token in common validation messages.
   *                      If not provided, uses labels from options.
   *                      Example: { host: "Domain or IP Address", port: "Port" }
   */
  validateAll(fieldLabels?: FieldLabelMap): boolean {
    const errors = getAllErrors(this._options.schema, this.$form)

    if (errors.length === 0) {
      this.clearAllErrors()
      return true
    }

    // Use provided fieldLabels or fall back to options fieldLabels
    const labelsToUse = fieldLabels ?? this._options.fieldLabels

    // Translate errors using i18nHelpers from rootStore
    const errorsToSet = translateValidationErrors(
      errors,
      this.rootStore.i18nHelpers,
      labelsToUse
    )

    // Type assertion: TFormField extends keyof TSchema & string, and errors come
    // from validating this._options.schema, so field names are guaranteed to match
    this._setAllErrors(errorsToSet as ValidationError<TFormField>[])
    this.focusFirstInvalidControl()
    return false
  }

  /**
   * Validates a single field against the schema
   * Returns true if valid, false if there are errors
   *
   * Useful for eagerly surfacing errors on a specific field (e.g., after an
   * external change strips an invalid value) without touching other fields.
   */
  @action
  validateField(field: TFormField): boolean {
    const errors = getAllErrors(this._options.schema, this.$form)
    const fieldErrors = errors.filter(e => e.field === field)

    if (fieldErrors.length === 0) {
      delete this.$errors[field]
      return true
    }

    const labelsToUse = this._options.fieldLabels
    const translated = translateValidationErrors(
      fieldErrors,
      this.rootStore.i18nHelpers,
      labelsToUse
    )

    this.$errors[field] = (translated[0] as ValidationError<TFormField>).message
    return false
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the entire form state (read-only)
   */
  @computed
  get form(): Readonly<TFormState> {
    return this.$form
  }

  /**
   * Gets all validation errors (read-only)
   */
  @computed
  get errors(): Readonly<Partial<Record<TFormField, string | null>>> {
    return this.$errors
  }

  /**
   * Gets the id to use on the form container for scoped invalid-field focus
   */
  @computed
  get validationScopeId(): string {
    return this.$validationScopeId
  }

  /**
   * Checks if form has unsaved changes compared to initial state
   */
  @computed
  get hasChanges(): boolean {
    return JSON.stringify(this.$form) !== JSON.stringify(this.$initialState)
  }

  /**
   * Gets changed fields as a record
   */
  @computed
  get changedFields(): Partial<TFormState> {
    const changes: Partial<TFormState> = {}

    for (const key in this.$form) {
      if (
        JSON.stringify(this.$form[key]) !==
        JSON.stringify(this.$initialState[key])
      ) {
        changes[key] = this.$form[key]
      }
    }

    return changes
  }

  /**
   * Actions
   */

  /**
   * Sets value for a specific field
   * Clears any existing error for the field (validation only happens on save)
   * Value type is inferred from the field
   */
  @action
  setValue<K extends TFormField>(field: K, value: TFormState[K]): void {
    this.$form[field] = value
    // Clear error for this field to remove stale errors as user types
    this._clearFieldError(field)
  }

  /**
   * Resets form to a new state (e.g., after loading data)
   * Clears all errors
   */
  @action
  resetTo(newState: TFormState): void {
    this.$form = { ...newState }
    this.$initialState = { ...newState }
    this.clearAllErrors()
  }

  /**
   * Resets form to initial state
   * Clears all errors
   */
  @action
  reset(): void {
    this.$form = { ...this.$initialState }
    this.clearAllErrors()
  }

  /**
   * Clears all form data and reset to empty/default state
   * Clears all errors
   */
  @action
  clear(defaultState: TFormState): void {
    this.$form = { ...defaultState }
    this.$initialState = { ...defaultState }
    this.clearAllErrors()
  }

  /**
   * Updates initial state to match current values
   * Used after successful save to prevent "unsaved changes" detection
   */
  @action
  updateInitialState(): void {
    this.$initialState = { ...this.$form }
  }

  /**
   * Clears all validation errors
   */
  @action
  clearAllErrors(): void {
    this.$errors = {}
  }

  /**
   * Sets a custom error message for a specific field
   * Useful for conditional validation logic outside the Zod schema
   */
  @action
  setCustomError(field: TFormField, message: string): void {
    this.$errors[field] = message
  }

  /**
   * Focuses the first invalid control within this form's validation scope
   * after queued state updates flush to the DOM.
   */
  focusFirstInvalidControl(): void {
    if (!this._options.focusOnValidationFailure) {
      return
    }

    queueMicrotask(() => {
      focusOnFirstInvalidControl(`#${CSS.escape(this.$validationScopeId)}`)
    })
  }

  /**
   * Private Methods
   */

  /**
   * Clears error for a specific field
   */
  @action
  private _clearFieldError(field: TFormField): void {
    if (this.$errors[field] !== undefined) {
      delete this.$errors[field]
    }
  }

  /**
   * Sets all validation errors from an array of ValidationError objects
   */
  @action
  private _setAllErrors(errors: ValidationError<TFormField>[]): void {
    this.$errors = {}
    for (const error of errors) {
      this.$errors[error.field] = error.message
    }
  }

  /**
   * Creates a unique, HTML-id-safe scope id for this form instance
   */
  private _createValidationScopeId(): string {
    const randomPart =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

    const safeRandomPart = randomPart.replace(/[^A-Za-z0-9_-]/g, '')
    return `form-${safeRandomPart}`
  }
}
