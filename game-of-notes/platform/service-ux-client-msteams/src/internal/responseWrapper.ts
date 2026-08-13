export interface Response {
  status?: (status: number) => any
  send?: (body: any) => any
  header?: (name: string, value: any) => any
}

export class ResponseWrapper implements Response {
  socket: any
  originalResponse?: any
  headers?: any
  body?: any

  constructor(functionResponse?: { [key: string]: any }) {
    this.socket = undefined
    this.originalResponse = functionResponse
  }

  end(..._args: any[]) {
    // do nothing since res.end() is deprecated in Azure Functions.
  }

  header(name: string, value: any) {
    this.headers[name] = value
  }

  send(body: any) {
    this.body = body
    this.originalResponse.body = body
  }

  status(status: number) {
    return this.originalResponse?.status(status)
  }
}
