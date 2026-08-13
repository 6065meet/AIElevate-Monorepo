---
applyTo: "**/*.ts"
---
# TypeScript Best Practices

## Code Organization Requirements

### 1. **Code Aeration**
- Add blank lines between logic blocks, functions, and class methods
- Separate imports from the main code with a blank line
- **IMPORT FORMATTING**: Keep imports grouped together without blank lines between them
- Add blank lines before and after class declarations
- Space out complex logic blocks for better readability
- **COMPACT CODE RULE**: Break up compact filter/map chains and conditional blocks:
  - Add blank lines between conditional checks in filters
  - Separate complex expressions onto multiple lines
  - Add spacing in method chains longer than 2 operations
  - Break down dense conditional logic with blank lines for readability

### 2. **Function vs Arrow Functions**
- Use `function` declarations for standalone utility functions and ad-hoc functions
- Reserve arrow functions for callbacks, event handlers, and class method assignments
- Function declarations are hoisted and provide better stack traces for debugging

### 3. **Return First Pattern**
- **FAVOR EARLY RETURNS**: Use early returns instead of nested if-else chains
- Handle error cases and edge cases first with immediate returns
- Avoid deep nesting by returning early when conditions are not met
- This reduces cognitive load and improves readability
- Example: `if (!data) return null` instead of wrapping the entire function in `if (data) { ... }`

### 4. **Class Organization (STRICT ORDER - REQUIRED)**
- **PROPERTIES FIRST**: ALL properties (public → private/protected) MUST come before constructor
- **CONSTRUCTOR**: After all properties, never before
- **METHODS BY VISIBILITY**: STRICT ORDER - public → protected → private (each group with section comments)
- Use underscore prefix for private/protected members (`_property`, `_method`)
- **NO EXCEPTIONS**: This order must always be followed

### 5. **Comments Strategy**
- Add descriptive block comments above classes and ALL public/protected methods
- Add comments above complex private methods (>10 lines or complex logic)
- Use simple descriptive comments, NOT JSDoc (TypeScript types provide sufficient documentation)
- **REQUIRED section headers**: "Public API Methods", "Protected Utility Methods", "Private Implementation"
- For MobX stores: Follow section structure instead of individual method comments

## Example

```typescript
import { SomeImport } from './SomeModule'
import { AnotherImport } from './AnotherModule'
import type { TypeImport } from './TypeModule'

/**
 * Processes input data and returns formatted output
 */
function processData(
  input: string,
  options: ProcessOptions = {},
  fallbackValue = ''
): string {
  if (!input) return fallbackValue

  let result = input

  // Apply processing logic
  for (const key of Object.keys(options)) {
    const value = options[key]

    if (value) {
      result = result.replace(key, value)
    }
  }

  return result
}

/**
 * Creates formatted output from input parameters
 */
export function createOutput(
  data?: InputData,
  config: Config = {}
): string {
  const baseValue = getBaseValue()

  if (data) {
    // Transform data logic here
  }

  return processData(baseValue, config)
}

/**
 * Manages data processing and state with MobX observables
 */
export class DataProcessor {
  // Public properties (ALWAYS FIRST)
  isLoading = false
  data: ProcessedData[] = []

  // Private/Protected properties (BEFORE CONSTRUCTOR - REQUIRED)
  private readonly _client: ApiClient
  private _cache = new Map<string, ProcessedData>()

  // Constructor (AFTER ALL PROPERTIES - NEVER BEFORE)
  constructor(client: ApiClient) {
    this._client = client
  }

  /**
   * Public API Methods
   */

  /**
   * Processes user input and returns result
   */
  async process(input: InputData): Promise<ProcessResult> {
    const processedData = { ...input }

    try {
      const response = await this._client.send(processedData)

      return {
        success: true,
        data: response.data
      }
    } catch (error) {
      return {
        success: false,
        error: error.message
      }
    }
  }

  /**
   * Clears all cached data
   */
  clearCache(): void {
    this._cache.clear()
    this.data = []
  }

  /**
   * Protected Utility Methods
   */

  /**
   * Safely stringifies data for logging
   */
  protected _formatOutput(data: any): string {
    return JSON.stringify(data, null, 2)
  }

  /**
   * Private Implementation
   */

  /**
   * Validates input data structure and content
   */
  private _validateInput(input: InputData): boolean {
    return input && typeof input === 'object'
  }

  private _transformData(rawData: any): ProcessedData {
    // Transform logic here - simple methods don't need comments
    return rawData
  }

  // Arrow functions are appropriate for event handlers and callbacks
  private _handleError = (error: Error): void => {
    console.error('Processing Error:', error)
  }
}
```

## Critical Rules (Non-Negotiable)

- **STRICT CLASS ORDER**: Properties (public → private) → Constructor → Methods (public → protected → private)
- **PROPERTIES BEFORE CONSTRUCTOR**: ALL property declarations MUST come before constructor
- **METHOD VISIBILITY ORDER**: Public methods first, then protected, then private - NO EXCEPTIONS
- **REQUIRED COMMENTS**: Block comments for classes, ALL public/protected methods
- **REQUIRED SECTIONS**: "Public API Methods", "Protected Utility Methods", "Private Implementation"
- **NO JSDOC**: TypeScript types provide documentation, use simple block comments
- **NAMING**: Underscore prefix for private/protected members
- **SPACING**: Blank lines between logical blocks and class sections
