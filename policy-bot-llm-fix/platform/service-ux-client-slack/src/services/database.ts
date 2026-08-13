// biome-ignore lint/style/useNodejsImportProtocol: <temporary before deciding how to store installations>
const fs = require('fs')
// biome-ignore lint/style/useNodejsImportProtocol: <temporary before deciding how to store installations>
const path = require('path')

import type { Installation } from '@slack/oauth'

const FAKE_DB_PATH = 'db.json'

export default class Database {
  private loadFakeDB() {
    const fakeDBPath = path.join(__dirname, FAKE_DB_PATH)
    const fakeDB = JSON.parse(fs.readFileSync(fakeDBPath))
    return fakeDB
  }

  private saveFakeDB(fakeDB: Record<string, Installation>) {
    const fakeDBPath = path.join(__dirname, FAKE_DB_PATH)
    fs.writeFileSync(fakeDBPath, JSON.stringify(fakeDB, null, 2))
  }

  async set(key: string, data: Installation) {
    const db = this.loadFakeDB()
    db[key] = data
    this.saveFakeDB(db)
  }
  async get(key: string): Promise<Installation> {
    const db = this.loadFakeDB()
    return db[key]
  }

  async delete(key: string) {
    const db = this.loadFakeDB()
    delete db[key]
    this.saveFakeDB(db)
  }
}
