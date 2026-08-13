import {
  action,
  computed,
  type IObservableValue,
  makeObservable,
  observable,
  toJS
} from 'mobx'
import { BaseStore } from './BaseStore'
import type { RootStore } from './RootStore'

/**
 * Generic object shape for form values keyed by field name.
 */
type StringFormValues = Record<string, string>

/**
 * Field-level errors keyed by form field name.
 */
export type FormFieldErrors<TValues extends StringFormValues> = Partial<
  Record<keyof TValues, string>
>

/**
 * Generic form state store for string-based onboarding forms.
 */
export class FormStore<TValues extends StringFormValues> extends BaseStore {
  private $values: IObservableValue<TValues>
  private $errors = observable.box<FormFieldErrors<TValues>>({})

  private $initialValues: TValues

  /**
   * Creates a form store with initial field values.
   */
  constructor(rootStore: RootStore, initialValues: TValues) {
    super(rootStore)

    this.$initialValues = { ...initialValues }
    this.$values = observable.box({ ...initialValues })

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Returns a single form field value.
   */
  getValue<TKey extends keyof TValues>(field: TKey): TValues[TKey] {
    return this.$values.get()[field]
  }

  /**
   * Sets a single form field value.
   */
  setValue<TKey extends keyof TValues>(
    field: TKey,
    value: TValues[TKey]
  ): void {
    this._setValue(field, value)
  }

  /**
   * Merges a partial value object into the current form values.
   */
  replaceValues(values: Partial<TValues>): void {
    this._setValues({
      ...this.$values.get(),
      ...values
    })
  }

  /**
   * Returns the error for one field.
   */
  getError(field: keyof TValues): string | undefined {
    return this.$errors.get()[field]
  }

  /**
   * Sets or clears the error for one field.
   */
  setError(field: keyof TValues, message?: string): void {
    if (!message) {
      this._clearError(field)
      return
    }

    this._setError(field, message)
  }

  /**
   * Replaces all field errors.
   */
  setErrors(errors: FormFieldErrors<TValues>): void {
    this._setErrors(errors)
  }

  /**
   * Clears one field error.
   */
  clearError(field: keyof TValues): void {
    this._clearError(field)
  }

  /**
   * Clears all field errors.
   */
  clearErrors(): void {
    this._setErrors({})
  }

  /**
   * Restores initial values and clears all field errors.
   */
  reset(): void {
    this._setValues({ ...this.$initialValues })
    this._setErrors({})
  }

  /**
   * Debug method to log current form internals.
   */
  __debug(): void {
    this.logger.info('FormStore __debug called', {
      values: toJS(this.$values.get()),
      errors: toJS(this.$errors.get()),
      initialValues: toJS(this.$initialValues),
      hasErrors: this.hasErrors
    })
  }

  /**
   * Computed Properties
   */

  /**
   * Returns whether any field currently has an error.
   */
  @computed
  get hasErrors(): boolean {
    return Object.keys(this.$errors.get()).length > 0
  }

  /**
   * Actions
   */

  /**
   * Sets one field value.
   */
  @action
  private _setValue<TKey extends keyof TValues>(
    field: TKey,
    value: TValues[TKey]
  ): void {
    this.$values.set({
      ...this.$values.get(),
      [field]: value
    })
  }

  /**
   * Replaces all field values.
   */
  @action
  private _setValues(values: TValues): void {
    this.$values.set(values)
  }

  /**
   * Sets one field error.
   */
  @action
  private _setError(field: keyof TValues, message: string): void {
    this.$errors.set({
      ...this.$errors.get(),
      [field]: message
    })
  }

  /**
   * Replaces all field errors.
   */
  @action
  private _setErrors(errors: FormFieldErrors<TValues>): void {
    this.$errors.set(errors)
  }

  /**
   * Private Methods
   */

  /**
   * Removes one field error from state.
   */
  @action
  private _clearError(field: keyof TValues): void {
    const nextErrors = { ...this.$errors.get() }
    delete nextErrors[field]

    this.$errors.set(nextErrors)
  }
}
