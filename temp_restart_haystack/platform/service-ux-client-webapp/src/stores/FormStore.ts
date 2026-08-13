import { action, computed, makeObservable, observable } from 'mobx'
import type { z } from 'zod'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'
import { focusOnFirstInvalidControl } from '@/src/utils/focusFieldValidation'
import type { FieldLabelMap } from '@/src/utils/validation/zodErrorTranslation'
import { translateValidationErrors } from '@/src/utils/validation/zodErrorTranslation'
import {
  extractSchemaDefaults,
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
  TFormState extends Record<string, unknown> = Record<string, unknown>,
  TField extends string = keyof TSchema & string
> {
  schema: z.ZodObject<TSchema>
  /**
   * Full initial form state. When provided, it is used as-is (bypassing schema
   * defaults). Omit this if you want the FormStore to derive initial state
   * entirely from schema `.default()` values plus any `runtimeDefaults`.
   */
  initialState?: TFormState
  /**
   * Runtime-derived overrides merged over schema-level defaults when
   * `initialState` is not provided. Use this for values that can only be
   * computed at runtime (e.g. current timezone, i18n-translated defaults).
   */
  runtimeDefaults?: Partial<TFormState>
  /**
   * Translation keys for each form field label. Must supply a key for every
   * field in the schema — TypeScript will enforce completeness.
   */
  fieldLabels?: FieldLabelMap<TField>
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
> extends BaseStore<FormStoreOptions<TSchema, TFormState, TFormField>> {
  @observable private $form: TFormState
  @observable private $errors: Partial<Record<TFormField, string | null>> = {}
  private $initialState: TFormState
  private readonly $validationScopeId: string

  /**
   * Constructs a new FormStore instance
   */
  constructor(
    rootStore: RootStore,
    options: FormStoreOptions<TSchema, TFormState, TFormField>
  ) {
    super(rootStore, options)

    const initial =
      options.initialState ?? this._buildState(options.runtimeDefaults)
    this.$form = { ...initial }
    this.$initialState = { ...initial }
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
  isRequired(field: TFormField) {
    return zodIsRequired(this._options.schema, field)
  }

  /**
   * Check if a field has validation errors
   */
  isInvalid(field: TFormField) {
    return this.$errors[field] !== undefined && this.$errors[field] !== null
  }

  /**
   * Get the error message for a specific field
   */
  getErrorMessage(field: TFormField) {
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
  validateAll(fieldLabels?: FieldLabelMap<TFormField>) {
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
  validateField(field: TFormField) {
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
  get validationScopeId() {
    return this.$validationScopeId
  }

  /**
   * Checks if form has unsaved changes compared to initial state
   */
  @computed
  get hasChanges() {
    return JSON.stringify(this.$form) !== JSON.stringify(this.$initialState)
  }

  /**
   * Gets changed fields as a record
   */
  @computed
  get changedFields() {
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
  setValue<K extends TFormField>(field: K, value: TFormState[K]) {
    this.$form[field] = value
    // Clear error for this field to remove stale errors as user types
    this._clearFieldError(field)
  }

  /**
   * Resets form to a new state (e.g., after loading data)
   * Clears all errors
   */
  @action
  resetTo(newState: TFormState) {
    this.$form = { ...newState }
    this.$initialState = { ...newState }
    this.clearAllErrors()
  }

  /**
   * Resets form to initial state
   * Clears all errors
   */
  @action
  reset() {
    this.$form = { ...this.$initialState }
    this.clearAllErrors()
  }

  /**
   * Clears all form data and reset to empty/default state.
   * Merges schema-level defaults with the provided overrides, so only fields
   * that differ from schema defaults need to be supplied.
   * Clears all errors.
   */
  @action
  clear(overrides?: Partial<TFormState>) {
    const newState = this._buildState(overrides)
    this.$form = { ...newState }
    this.$initialState = { ...newState }
    this.clearAllErrors()
  }

  /**
   * Returns form values with all schema transforms applied (e.g. .trim()).
   * Use this when building API payloads so that transformed values are sent,
   * rather than the raw form input that the UI is still displaying.
   * Falls back to raw form state if parsing unexpectedly fails post-validation.
   */
  getParsedValues() {
    const result = this._options.schema.safeParse(this.$form)
    return result.success
      ? result.data
      : (this.$form as z.output<z.ZodObject<TSchema>>)
  }

  /**
   * Like `changedFields`, but compares post-transform values so that fields
   * that are textually different but transform to the same value (e.g. a
   * string with leading/trailing spaces vs. its trimmed version) are NOT
   * reported as changed. The returned values are also post-transform, making
   * the result safe to use directly in API payloads.
   */
  getParsedChangedFields() {
    const current = this.getParsedValues()
    const initialResult = this._options.schema.safeParse(this.$initialState)
    const initial = initialResult.success
      ? initialResult.data
      : (this.$initialState as z.output<z.ZodObject<TSchema>>)

    const changes: Partial<z.output<z.ZodObject<TSchema>>> = {}
    for (const key in this.$form) {
      if (
        JSON.stringify((current as Record<string, unknown>)[key]) !==
        JSON.stringify((initial as Record<string, unknown>)[key])
      ) {
        ;(changes as Record<string, unknown>)[key] = (
          current as Record<string, unknown>
        )[key]
      }
    }
    return changes
  }

  /**
   * Returns a plain-object copy of the current form values.
   * Useful for taking an external snapshot without affecting `$initialState`
   * (and therefore not disturbing `hasChanges` / the drawer-level unsaved-changes guard).
   */
  getSnapshot() {
    return { ...this.$form }
  }

  /**
   * Restores form values from a previously captured `getSnapshot()` result.
   * Only `$form` is updated — `$initialState` is left untouched so
   * `hasChanges` (and the drawer-level unsaved-changes guard) remain correct.
   */
  @action
  restoreSnapshot(snapshot: Record<string, unknown>) {
    this.$form = { ...snapshot } as TFormState
    this.clearAllErrors()
  }

  /**
   * Updates initial state to match current values
   * Used after successful save to prevent "unsaved changes" detection
   */
  @action
  updateInitialState() {
    this.$initialState = { ...this.$form }
  }

  /**
   * Applies schema transforms to both `$form` and `$initialState`.
   * Call after a successful save so that:
   * - The UI displays trimmed/normalized values (e.g. leading/trailing whitespace removed)
   * - `hasChanges` correctly returns false after save
   * - `getParsedChangedFields()` baseline reflects what was actually sent to the API
   */
  @action
  applyTransforms() {
    const parsed = this.getParsedValues()
    this.$form = { ...parsed } as TFormState
    this.$initialState = { ...parsed } as TFormState
  }

  /**
   * Clears all validation errors
   */
  @action
  clearAllErrors() {
    this.$errors = {}
  }

  /**
   * Sets a custom error message for a specific field
   * Useful for conditional validation logic outside the Zod schema
   */
  @action
  setCustomError(field: TFormField, message: string) {
    this.$errors[field] = message
  }

  /**
   * Focuses the first invalid control within this form's validation scope
   * after queued state updates flush to the DOM.
   */
  focusFirstInvalidControl() {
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
  private _clearFieldError(field: TFormField) {
    if (this.$errors[field] !== undefined) {
      delete this.$errors[field]
    }
  }

  /**
   * Sets all validation errors from an array of ValidationError objects
   */
  @action
  private _setAllErrors(errors: ValidationError<TFormField>[]) {
    this.$errors = {}
    for (const error of errors) {
      this.$errors[error.field] = error.message
    }
  }

  /**
   * Merges schema-level defaults with caller-provided overrides.
   * Fields with `.default()` in the schema are used as the base; overrides take precedence.
   */
  private _buildState(overrides?: Partial<TFormState>): TFormState {
    const schemaDefaults = extractSchemaDefaults(this._options.schema)
    return { ...schemaDefaults, ...overrides } as unknown as TFormState
  }

  /**
   * Creates a unique, HTML-id-safe scope id for this form instance
   */
  private _createValidationScopeId() {
    const randomPart =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

    const safeRandomPart = randomPart.replace(/[^A-Za-z0-9_-]/g, '')
    return `form-${safeRandomPart}`
  }
}
