import { action, computed, makeObservable, observable } from 'mobx'

/**
 * Tracks the unlock/reveal state shared by every masked-secret-with-an-
 * edit-mode-lock-toggle field in this module (SQL password, SMB password,
 * API client secret). Each of UpsertDatabaseConnectionFormStore,
 * UpsertFileShareFormStore, and UpsertApiConnectionFormStore previously
 * reimplemented this same two-flag state machine independently; composing
 * one instance per secret field keeps the unlock/lock/visibility/reset
 * transitions in one place instead of three.
 *
 * Value clearing (setting the underlying form field back to '') and any
 * logging remain the owning store's responsibility, since only the store
 * knows its FormStore instance and field name.
 */
export class SecretFieldController {
  @observable private $isUnlocked: boolean = false
  @observable private $isVisible: boolean = false

  constructor() {
    makeObservable(this)
  }

  @computed
  get isUnlocked(): boolean {
    return this.$isUnlocked
  }

  @computed
  get isVisible(): boolean {
    return this.$isVisible
  }

  /**
   * Unlocks the field for editing. Visibility is unaffected — the field
   * starts masked until the caller opts into revealing it.
   */
  @action
  unlock(): void {
    this.$isUnlocked = true
  }

  /**
   * Locks the field and hides its value. Shared by every code path that
   * resets or re-locks the field (init, reset, clear, test/save lifecycle
   * transitions) so the two flags can't drift out of sync.
   */
  @action
  lockAndHide(): void {
    this.$isUnlocked = false
    this.$isVisible = false
  }

  @action
  toggleVisibility(): void {
    this.$isVisible = !this.$isVisible
  }

  @action
  hide(): void {
    this.$isVisible = false
  }
}
