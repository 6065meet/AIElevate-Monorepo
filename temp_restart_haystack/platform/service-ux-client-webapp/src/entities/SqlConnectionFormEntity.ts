/**
 * Encapsulates a SQL connection config as seen from the backend and provides
 * the form values the database-connection form needs, plus the API payload builder.
 *
 * Centralises port number ↔ string conversion and user ↔ username mapping so
 * the form store and coordinator stores never need to reproduce that logic.
 */
export class SqlConnectionFormEntity {
  private readonly _host: string
  private readonly _port: number | undefined
  private readonly _database: string
  private readonly _user: string

  constructor(config: {
    host?: string
    port?: number
    database?: string
    user?: string
  }) {
    this._host = config.host ?? ''
    this._port = config.port
    this._database = config.database ?? ''
    this._user = config.user ?? ''
  }

  /**
   * Values ready to pass directly to `FormStore.resetTo()`.
   * Port is kept as a string because the form field is a text input.
   */
  get formValues(): {
    host: string
    port: string
    database: string
    username: string
    password: string
  } {
    return {
      host: this._host,
      port: this._port !== undefined ? String(this._port) : '',
      database: this._database,
      username: this._user,
      password: ''
    }
  }

  /**
   * Builds the SQL API config object from form field values.
   *
   * @param formValues - Current parsed form state (host, port as string, database, username).
   * @param encodedPassword - Already base64-encoded password, omit when not changing.
   */
  buildApiConfig(
    formValues: {
      host: string
      port: string
      database: string
      username: string
    },
    encodedPassword: string
  ): {
    type: 'sql'
    host: string
    port: number
    database: string
    user: string
    password: string
  }
  buildApiConfig(
    formValues: {
      host: string
      port: string
      database: string
      username: string
    },
    encodedPassword?: string
  ): {
    type: 'sql'
    host: string
    port: number
    database: string
    user: string
    password?: string
  }
  buildApiConfig(
    formValues: {
      host: string
      port: string
      database: string
      username: string
    },
    encodedPassword?: string
  ): {
    type: 'sql'
    host: string
    port: number
    database: string
    user: string
    password?: string
  } {
    const config: {
      type: 'sql'
      host: string
      port: number
      database: string
      user: string
      password?: string
    } = {
      type: 'sql',
      host: formValues.host,
      port: Number.parseInt(formValues.port, 10),
      database: formValues.database,
      user: formValues.username
    }
    if (encodedPassword !== undefined) {
      config.password = encodedPassword
    }
    return config
  }
}
