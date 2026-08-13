export type DocIdsPayload = {
  doc_ids: string[]
}

export type DocumentUpdate = {
  _id: string
  body: {
    user: {
      [key: string]: any
    }
  }
}

export type DocumentUpdateArray = Array<DocumentUpdate>

export type BulkActionResult = {
  success: number
  deleted: number
  failed: number
  errors: Record<string, any>[]
}

export type InputPayload = {
  emails: string[]
  properties?: {
    [key: string]: any
  }
}
