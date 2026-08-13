---
applyTo: "**/*Store.ts"
---
# MobX Stores - Complete Guidelines

## Code Organization Requirements

### 1. **MobX Store Structure (STRICT ORDER - REQUIRED)**
Follow this exact 5-section structure with clear comment sections:

1. **Constructor** (with options interface if needed)
2. **Public Methods**
3. **Computed Properties**
4. **Actions**
5. **Private Methods** (including Static Methods)

### 2. **TypeScript & Code Quality Standards**

#### **Code Aeration**
- Add blank lines between logic blocks, functions, and class methods
- Separate imports from the main code with a blank line
- **IMPORT FORMATTING**: Keep imports grouped together without blank lines between them
- Add blank lines before and after class declarations
- Space out complex logic blocks for better readability
- **COMPACT CODE RULE**: Break up compact filter/map chains and conditional blocks

#### **Return First Pattern**
- **FAVOR EARLY RETURNS**: Use early returns instead of nested if-else chains
- Handle error cases and edge cases first with immediate returns
- Avoid deep nesting by returning early when conditions are not met
- Example: `if (!data) return null` instead of wrapping the entire function in `if (data) { ... }`

#### **Function vs Arrow Functions**
- Use `function` declarations for standalone utility functions
- Reserve arrow functions for callbacks, event handlers, and class method assignments
- Function declarations provide better stack traces for debugging

### 3. **MobX Specific Rules**

#### **Decorators & Observable Properties - CRITICAL DISTINCTION**
- **NEVER convert non-observable to observable**: Do not add `@observable` to properties that are not already observable
- **ONLY modify existing observables**: Only add `@observable` decorator and apply naming conventions to properties that are already observable in the code
- **NEW properties only**: When creating brand new properties, make them `@observable private $propertyName` if they need to be observable
- **EXISTING non-observable properties**: Leave them completely unchanged - do not add `@observable` decorator
- **EXISTING observable properties**: Add proper `@observable` decorator and apply `$` naming convention if missing
- **Use decorators strategically**: Apply `@computed` ONLY to getters that access observable properties (those with `$` prefix), and `@action` decorators to methods that modify observables
- **@computed rule**: Only add `@computed` to getters that access observable properties - if the getter doesn't access any `$` prefixed properties, do NOT add `@computed`
- **No runInAction**: Create dedicated action methods instead of using `runInAction`

#### **Property Modification Rules**
- **DO NOT CHANGE**: Non-observable properties to observable (e.g., `private _stores` stays `private _stores`, no `@observable`)
- **DO MODIFY**: Existing observable properties to follow conventions (add `@observable` decorator, apply `$` prefix if missing)
- **DO ADD**: `@observable` only to properties that are already intended to be observable in the existing code
- **PRESERVE**: All existing property visibility (private/public/protected) and behavior

#### **Store Inheritance & Construction**
- **Extend BaseStore**: All stores must extend BaseStore (unless they already extend another store class)
- **Constructor**: Must call `makeObservable(this)` without a second argument when using decorators
- **Constructor parameters**: Must accept `rootStore: RootStore` and optional `options` parameter, pass both to `super()`
- **Generic types**: If passing options to BaseStore, define an options interface and pass it as generic type: `extends BaseStore<YourOptionsInterface>`
- **Super call**: Call `super(rootStore, options)` if you have options, or `super(rootStore, null)` if no options are needed

#### **Access Patterns**
- **Options access**: Access options via `this._options` (defaults to null if no options passed)
- **Store access**: Access other stores via `this.rootStore.stores` (e.g., `this.rootStore.stores.userStore`)
- **Access observables**: Use computed getters to expose observable properties publicly

### 4. **Naming & Documentation**

#### **Naming Conventions**
- **Private methods**: Must be prefixed with `_` (e.g., `private _helperMethod()`)
- **NEW Observable properties**: Must be private and prefixed with `$` (e.g., `@observable private $myProperty`)
- **EXISTING Observable properties**: Apply `$` prefix only if the property is already observable

#### **Comments Strategy - NO JSDOC!**
- **ABSOLUTELY NO JSDOC**: No `@param`, `@returns`, or any JSDoc tags
- Use simple descriptive block comments for classes and ALL public methods, computed properties, actions
- TypeScript types provide all parameter and return type documentation needed
- Keep comments simple and descriptive, focusing on WHAT the method does, not HOW
- **REQUIRED SECTIONS**: Clear section headers for organization

## Complete Example

```typescript
import { action, computed, makeObservable, observable } from 'mobx'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Options interface for the store (only define if you need options)
 */
interface ExampleStoreOptions {
  someSetting?: boolean
  anotherOption?: string
}

/**
 * Example store with comprehensive MobX implementation
 */
class ExampleStoreWithOptions extends BaseStore<ExampleStoreOptions> {
  @observable private $property: string = ''
  @observable private $isLoading: boolean = false
  @observable private $data: DataType[] = []

  /**
   * Constructs a new ExampleStore instance
   */
  constructor(rootStore: RootStore, options?: ExampleStoreOptions) {
    super(rootStore, options)

    // Access options via this._options (defaults to null if no options passed)
    if (this._options?.someSetting) {
      // Use options
    }

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Loads data from the server with error handling
   */
  async loadData(): Promise<void> {
    // Early return pattern
    if (this.$isLoading) return

    try {
      this._setLoading(true)

      const response = await this._fetchDataFromApi()

      this._setData(response.data)
    } catch (error) {
      console.error('Failed to load data:', error)
      this._handleError(error)
    } finally {
      this._setLoading(false)
    }
  }

  /**
   * Clears all data and resets state
   */
  clearData(): void {
    this._setData([])
    this._setProperty('')
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the current property value in uppercase
   */
  @computed
  get property(): string {
    return this.$property.toUpperCase()
  }

  /**
   * Determines if the store is currently loading
   */
  @computed
  get isLoading(): boolean {
    return this.$isLoading
  }

  /**
   * Gets the current data array
   */
  @computed
  get data(): DataType[] {
    return this.$data
  }

  /**
   * Checks if any data is available
   */
  @computed
  get hasData(): boolean {
    return this.$data.length > 0
  }

  /**
   * Actions
   */

  /**
   * Updates the property value
   */
  @action
  setProperty(value: string): void {
    this.$property = value
  }

  /**
   * Private Methods
   */

  /**
   * Sets the loading state
   */
  @action
  private _setLoading(loading: boolean): void {
    this.$isLoading = loading
  }

  /**
   * Updates the data array
   */
  @action
  private _setData(data: DataType[]): void {
    this.$data = data
  }

  /**
   * Fetches data from the API
   */
  private async _fetchDataFromApi(): Promise<ApiResponse> {
    // Early return for validation
    if (!this.rootStore.stores.authStore.isAuthenticated) {
      throw new Error('User not authenticated')
    }

    const response = await fetch('/api/data')

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }

    return response.json()
  }

  /**
   * Handles errors from API calls
   */
  private _handleError(error: Error): void {
    // Simple error handling - no complex logic needs comments
    console.error('Store error:', error.message)
  }

  // Arrow functions are appropriate for event handlers and callbacks
  private _onDataUpdate = (newData: DataType[]): void => {
    this._setData(newData)
  }

  /**
   * Static Methods
   */

  /**
   * Creates a default instance of the store
   */
  static createDefault(rootStore: RootStore): ExampleStoreWithOptions {
    return new ExampleStoreWithOptions(rootStore, {
      someSetting: true,
      anotherOption: 'default'
    })
  }
}

/**
 * Example store without options
 */
class ExampleStoreNoOptions extends BaseStore {
  @observable private $property: string = ''

  /**
   * Constructs a new ExampleStore instance without options
   */
  constructor(rootStore: RootStore) {
    super(rootStore, null) // Pass null when no options are needed
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Computed Properties
   */

  /**
   * Gets the current property value in uppercase
   */
  @computed
  get property(): string {
    return this.$property.toUpperCase()
  }

  /**
   * Actions
   */

  /**
   * Updates the property value
   */
  @action
  setProperty(value: string): void {
    this.$property = value
  }

  /**
   * Private Methods
   */

  /**
   * Static Methods
   */
}

/**
 * Example of handling existing store with mixed property types
 */
class ExistingStoreExample extends BaseStore {
  // CORRECT: Non-observable property - leave unchanged, do NOT add @observable
  private _environment: Environment | null = null
  private _config: Config

  // CORRECT: If property was already observable, add decorator and naming convention
  @observable private $existingObservableData: string = ''

  // CORRECT: Brand new observable properties use $ prefix
  @observable private $newProperty: boolean = false

  constructor(rootStore: RootStore, environment: Environment) {
    super(rootStore, null)

    // Non-observable assignment - perfectly fine
    this._environment = environment
    this._config = defaultConfig

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Computed Properties
   */

  // CORRECT: Non-observable getter - no @computed decorator (doesn't access $-prefixed properties)
  get environment(): Environment {
    if (!this._environment) {
      throw new Error('Environment not found')
    }
    return this._environment
  }

  // CORRECT: Observable getter - add @computed decorator (accesses $-prefixed property)
  @computed
  get existingObservableData(): string {
    return this.$existingObservableData
  }

  // CORRECT: Getter accessing multiple observables - add @computed decorator
  @computed
  get computedValue(): string {
    return `${this.$firstName} ${this.$lastName}`
  }

  // CORRECT: Getter with logic but no observable access - no @computed decorator
  get staticComputedValue(): string {
    return this._nonObservableProperty.toUpperCase()
  }

  /**
   * Actions
   */

  // CORRECT: Action that modifies observable - add @action decorator
  @action
  setExistingObservableData(value: string): void {
    this.$existingObservableData = value
  }

  /**
   * Private Methods
   */
}

/**
 * Example store with only new properties
 */
class NewStoreExample extends BaseStore {
  // All new observable properties use $ prefix
  @observable private $property: string = ''
  @observable private $isLoading: boolean = false
  @observable private $data: DataType[] = []

  constructor(rootStore: RootStore, options?: ExampleStoreOptions) {
    super(rootStore, options)
    makeObservable(this)
  }

  // ...existing code...
}
```

## Critical Rules (Non-Negotiable)

### **Property Handling Rules - MOST IMPORTANT**
- **NEVER add @observable to non-observable properties**: If a property is not already observable, leave it unchanged
- **ONLY modify existing observables**: Add `@observable` decorator and naming conventions only to properties that are already observable
- **PRESERVE existing behavior**: Do not change the observable/non-observable nature of existing properties
- **NEW properties only**: Apply full observable conventions (`@observable private $name`) only to brand new properties you create

### **MobX Structure Rules**
- **STRICT 5-SECTION ORDER**: Constructor → Public Methods → Computed Properties → Actions → Private Methods/Static Methods
- **Observable properties**: Only for NEW properties or existing observables - must be private and prefixed with `$`
- **makeObservable call**: Call `makeObservable(this)` without a second argument when using decorators
- **Store inheritance**: Must extend BaseStore (unless already extending another store class like BaseTableStore)

### **Comment Rules - ABSOLUTELY NO JSDOC**
- **NO JSDOC TAGS**: Never use `@param`, `@returns`, `@throws`, or any JSDoc syntax
- **SIMPLE BLOCK COMMENTS**: Use `/** */` for method descriptions only
- **TYPESCRIPT PROVIDES TYPES**: Parameter and return types are documented by TypeScript
- **REQUIRED COMMENTS**: Block comments for classes, ALL public methods, computed properties, and actions
- **REQUIRED SECTIONS**: Clear section headers for organization

### **TypeScript Integration Rules**
- **RETURN FIRST PATTERN**: Use early returns instead of nested if-else chains
- **NAMING**: Underscore prefix for private/protected members
- **SPACING**: Blank lines between logical blocks and class sections

### **Constructor & Access Rules**
- **Constructor signature**: `constructor(rootStore: RootStore, options?: YourOptionsType)` or `constructor(rootStore: RootStore)` if no options
- **Super call**: Call `super(rootStore, options)` if you have options, or `super(rootStore, null)` if no options
- **Options access**: Access options via `this._options` (defaults to null if no options passed)
- **Store access**: Access other stores via `this.rootStore.stores`
- **Access observables**: Use computed getters to expose observable properties publicly

### **Method & Action Rules**
- **@computed**: ONLY add to getters that access observable properties (those with `$` prefix) - do NOT add to getters that only access non-observable properties
- **@action**: Only add to methods that modify observable properties
- **No runInAction**: Create dedicated action methods instead
- **Clear sections**: Each section must be clearly marked with the comment format shown above
- **Consistent ordering**: Always maintain the 5-section structure even if some sections are empty
