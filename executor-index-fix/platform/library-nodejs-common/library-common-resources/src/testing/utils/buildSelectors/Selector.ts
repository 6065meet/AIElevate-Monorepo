export class Selector {
  testId: string
  testIdKey: string | null
  typescriptSelectorName: string | null

  constructor(
    testId: string,
    testIdKey: string | null,
    typescriptSelectorName: string | null
  ) {
    this.testId = testId
    this.testIdKey = testIdKey
    this.typescriptSelectorName = typescriptSelectorName
  }

  /**
   * Build the test ID string for querying the DOM.
   */
  buildTestIdString(): string {
    if (this.testId && this.testIdKey) {
      return `[data-testid="${this.testId}"][data-testid-key="${this.testIdKey}"]`
    }

    return `[data-testid="${this.testId}"]`
  }

  /**
   * Build the TypeScript selector string.
   */
  buildTSString(): string | null {
    if (!this.typescriptSelectorName) {
      return null
    }

    if (!this.testIdKey) {
      return this.typescriptSelectorName
    }

    return `[${this.typescriptSelectorName}, '${this.testIdKey}']`
  }
}
