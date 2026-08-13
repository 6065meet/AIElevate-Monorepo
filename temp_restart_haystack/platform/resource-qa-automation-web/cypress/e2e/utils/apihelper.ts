type FieldMode = 'exactText' | 'containsText' | 'keyPhrases'

class APIHelper {
  generatedUserEmail: string
  generatedUserName: string
  private url = Cypress.env('baseUrl')

  getByPath = (obj: any, path: string) => path.split('.').reduce((acc, key) => acc?.[key], obj)

  verifyNumberDataField(locator: string, claimId: string, fieldPath: string) {
    cy.get(locator)
      .invoke('text')
      .then(uiValue => {
        cy.readFile(`cypress/fixtures/claim-${claimId}.json`).then(claim => {
          const expected = this.getByPath(claim, fieldPath)

          // Normalize UI: strip non-numeric and convert
          const uiAmount = Number(uiValue.toString().replace(/[^\d.-]/g, '') || 0)

          let apiRaw = Number(expected ?? 0)

          // If API has decimal part (e.g. 0.95), treat as fraction and convert to %
          if (!Number.isInteger(apiRaw)) {
            apiRaw = apiRaw * 100
          }

          const apiAmount = Number(apiRaw.toFixed(2))
          const uiNormalized = Number(uiAmount.toFixed(2))

          expect(uiNormalized, `UI ${fieldPath} matches normalized API value`).to.eq(apiAmount)
        })
      })
  }

  private normalize(text: string) {
    return text.toLowerCase().replace(/\s+/g, ' ').trim()
  }

  verifyField(
    locator: string,
    claimId: string,
    fieldPath: string,
    mode: FieldMode = 'exactText',
    options?: { keyPhrases?: string[] }
  ) {
    cy.get(locator)
      .invoke('text')
      .then(uiValue => {
        cy.readFile(`cypress/fixtures/claim-${claimId}.json`).then(claim => {
          const expected = this.getByPath(claim, fieldPath)

          const uiText = this.normalize(uiValue.toString())
          const apiText = this.normalize(String(expected ?? ''))

          if (mode === 'exactText') {
            expect(uiText, `UI ${fieldPath} matches fixture (text)`).to.eq(apiText)
            return
          }

          if (mode === 'containsText') {
            expect(uiText, `UI ${fieldPath} contains fixture text`).to.contain(apiText)
            return
          }

          if (mode === 'keyPhrases') {
            const phrases = options?.keyPhrases ?? []
            phrases.forEach(phrase => {
              expect(uiText, `UI ${fieldPath} contains key phrase: "${phrase}"`).to.contain(
                this.normalize(phrase)
              )
            })
          }
        })
      })
  }

  formatDateToMMDDYYYY(isoDate: string): string {
    if (!isoDate) return ''

    const date = new Date(isoDate)

    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    const year = date.getFullYear()

    return `${month}/${day}/${year}`
  }

  verifyDateField(locator: string, claimId: string, fieldPath: string) {
    cy.get(locator)
      .invoke('text')
      .then(uiValue => {
        cy.readFile(`cypress/fixtures/claim-${claimId}.json`).then(claim => {
          const rawDate = this.getByPath(claim, fieldPath)

          // Convert API ISO date to MM/DD/YYYY
          const formattedApiDate = this.formatDateToMMDDYYYY(rawDate)

          const uiText = this.normalize(uiValue.toString())

          expect(uiText, `UI ${fieldPath} matches formatted API date`).to.eq(formattedApiDate)
        })
      })
  }

  randomAlpha(len: number = 5): string {
    const chars = 'abcdefghijklmnopqrstuvwxyz'
    let out = ''

    const array = new Uint32Array(len)
    crypto.getRandomValues(array)

    for (let i = 0; i < len; i++) {
      out += chars[array[i] % chars.length]
    }

    return out
  }

  buildInternalUserPayload() {
    const suffix = this.randomAlpha(5)
    const base = `internaluiautomationuser_${suffix}`

    this.generatedUserEmail = `${base}@ailevate.com`
    this.generatedUserName = base

    return {
      user: {
        email: this.generatedUserEmail,
        name: base,
        active: true,
        roles: ['role_admin'],
        groups: []
      }
    }
  }

  createInternalUser() {
    const body = this.buildInternalUserPayload()

    cy.request({
      method: 'POST',
      url: `${this.url}/api/internal/users`,
      body
    }).then(response => {
      expect(response.status).to.eq(200)
      cy.task('log', `Created user email: ${this.generatedUserEmail}`)
      const userData = {
        email: this.generatedUserEmail,
        name: this.generatedUserName
      }
      cy.writeFile('cypress/fixtures/runtime/user.json', userData)
    })
  }

  deleteInternalUser() {
    const filePath = 'cypress/fixtures/runtime/user.json'

    cy.task('fileExists', filePath).then(exists => {
      if (!exists) {
        cy.task('log', 'User file not found, skipping deleteInternalUser')
        return
      }

      cy.readFile(filePath, { log: false }).then(user => {
        if (!user || !user.email) {
          cy.task('log', 'No user found to delete')
          return
        }

        cy.request({
          method: 'DELETE',
          url: `${this.url}/api/internal/users`,
          body: {
            email: user.email
          },
          failOnStatusCode: false
        }).then(response => {
          cy.task('log', `Delete response status: ${response.status}`)

          if (response.status === 200 || response.status === 204) {
            cy.task('log', `Deleted user email: ${user.email}`)

            cy.task('deleteFile', filePath)
          } else {
            cy.task('log', 'User deletion failed or already deleted')
          }
        })
      })
    })
  }
}

export default APIHelper
