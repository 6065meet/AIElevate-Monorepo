const DEFAULT_SMB_PORT = 445

/**
 * Encapsulates an SMB connection config as seen from the backend and provides
 * the form values the file-share form needs, plus the API payload builder.
 *
 * Centralises all host/share ↔ UNC-path conversion so the form store and
 * coordinator stores never need to reproduce the regex logic.
 */
export class SmbConnectionFormEntity {
  private readonly _host: string
  private readonly _share: string
  private readonly _user: string
  private readonly _port: number

  constructor(config: {
    host?: string
    share?: string
    user?: string
    port?: number
  }) {
    this._host = config.host ?? ''
    this._share = config.share ?? ''
    this._user = config.user ?? ''
    this._port = config.port ?? DEFAULT_SMB_PORT
  }

  /**
   * The UNC path the form `smbPath` field should be initialised with.
   * Reconstructs \\host\share when both parts are present.
   */
  get smbPath(): string {
    if (this._host && this._share) {
      return `\\\\${this._host}\\${this._share}`
    }
    return this._host
  }

  /**
   * Values ready to pass directly to `FormStore.resetTo()`.
   */
  get formValues(): { smbPath: string; username: string; password: string } {
    return {
      smbPath: this.smbPath,
      username: this._user,
      password: ''
    }
  }

  /**
   * Builds the SMB API config object from the current form values.
   * Splits the UNC path back into host + share.
   *
   * @param smbPath - The current form `smbPath` value (trimmed UNC string).
   * @param username - The current form `username` value.
   * @param encodedPassword - Already base64-encoded password, omit when not changing.
   */
  buildApiConfig(
    smbPath: string,
    username: string,
    encodedPassword: string
  ): {
    type: 'smb'
    host: string
    share: string
    port: number
    user: string
    password: string
  }
  buildApiConfig(
    smbPath: string,
    username: string,
    encodedPassword?: string
  ): {
    type: 'smb'
    host: string
    share: string
    port: number
    user: string
    password?: string
  }
  buildApiConfig(
    smbPath: string,
    username: string,
    encodedPassword?: string
  ): {
    type: 'smb'
    host: string
    share: string
    port: number
    user: string
    password?: string
  } {
    const [host = '', share = ''] =
      SmbConnectionFormEntity.parseUNCPath(smbPath)
    const config: {
      type: 'smb'
      host: string
      share: string
      port: number
      user: string
      password?: string
    } = {
      type: 'smb',
      host,
      share,
      port: this._port,
      user: username
    }
    if (encodedPassword !== undefined) {
      config.password = encodedPassword
    }
    return config
  }

  /**
   * Splits a UNC path (\\host\share or smb://host/share) into [host, share].
   * Returns empty strings for missing parts — never throws.
   */
  static parseUNCPath(smbPath: string): [string, string] {
    const parts = smbPath
      .replace(/^\\\\/, '')
      .replace(/^smb:\/\//, '')
      .split(/[\\/]/)
      .filter(Boolean)
    const host = parts[0] ?? ''
    const share = parts.slice(1).join('\\')
    return [host, share]
  }
}
