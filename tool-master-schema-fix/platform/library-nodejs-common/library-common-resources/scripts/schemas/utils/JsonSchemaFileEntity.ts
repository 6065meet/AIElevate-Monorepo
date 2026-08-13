import * as path from 'node:path'
import camelCase from 'lodash.camelcase'

export interface JsonSchema {
  $id: string
}

export interface JsonSchemaData {
  relPath: string
  content: JsonSchema
}

export class JsonSchemaFileEntity {
  constructor(private _data: JsonSchemaData) {}

  get rawName(): string {
    return this.filename.replace('.json', '')
  }

  get name(): string {
    return this.toSafeIdentifier(this.rawName)
  }

  get camelCasedName(): string {
    return this.toSafeIdentifier(this.relPath.replace('.json', ''))
  }

  get upperCasedName(): string {
    function _capitalize(s: string): string {
      if (s.length === 0) return s
      return s.charAt(0).toUpperCase() + s.slice(1)
    }

    return _capitalize(this.camelCasedName)
  }

  get relPath(): string {
    return this._data.relPath
  }

  get content(): JsonSchema {
    return this._data.content
  }

  get filename(): string {
    return path.basename(this._data.relPath)
  }

  get categoryName(): string {
    return path.dirname(this._data.relPath)
  }

  get tsFileName(): string {
    return `${this.rawName}.ts`
  }

  get exportPath(): string {
    return [this.categoryName, this.rawName].join('/')
  }

  private toSafeIdentifier(value: string): string {
    const identifier = camelCase(value)

    if (/^[0-9]/.test(identifier)) {
      return `_${identifier}`
    }

    return identifier
  }
}
