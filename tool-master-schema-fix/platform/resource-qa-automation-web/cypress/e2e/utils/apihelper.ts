type FieldMode = 'exactText' | 'containsText' | 'keyPhrases'

class APIHelper {
  generatedUserEmail: string = ''
  generatedUserName: string = ''
  private url = Cypress.expose('APP_URL')
  private userAccountDomain = Cypress.expose('USER_ACCOUNT_DOMAIN')
  private buildId = Cypress.expose('build_id')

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

  buildInternalUserPayload(role: string = 'role_admin', prefix: string = 'uiautomationuser') {
    const suffix = this.randomAlpha(5)
    const base = `${prefix}${suffix}build${this.buildId}`

    this.generatedUserEmail = `${base}@${this.userAccountDomain}`
    this.generatedUserName = base

    return {
      user: {
        email: this.generatedUserEmail,
        name: base,
        active: true,
        roles: [role],
        groups: []
      }
    }
  }

  // logToPipeline writes a line to BOTH the Cypress runner log (for local
  // debugging) and to a pipeline-output.log file under cypress/reports.
  // We use cy.writeFile (a first-class Cypress command) instead of
  // cy.task('log',...) because cy.task is fragile in lifecycle hooks
  // (Before/AfterAll) under parallel load on qa-dev-playground — when the
  // cucumber preprocessor's task handlers tear down between tests, cy.task
  // throws `cy.task() must only be invoked from spec/support` and corrupts
  // the preprocessor state machine, producing the
  // `Unexpected state in afterSpecHandler` failure visible in the ADO logs.
  // The pipeline displays this file via the `Display Cypress Test Logs` step
  // (see automated-sanity-web-test.yaml) so the messages still appear in the
  // Azure DevOps pipeline output, just at end-of-run instead of in real time.
  logToPipeline(msg: string) {
    cy.writeFile('cypress/reports/pipeline-output.log', `${msg}\n`, {
      flag: 'a+',
      log: false
    })
    cy.log(msg)
  }

  createInternalUser(role?: string, prefix?: string) {
    const body = this.buildInternalUserPayload(role, prefix)
    const userData = {
      email: this.generatedUserEmail,
      name: this.generatedUserName
    }
    const writeRuntimeUser = () => {
      cy.writeFile('cypress/fixtures/runtime/user.json', userData)
    }

    cy.request({
      method: 'POST',
      url: `${this.url}/api/internal/users`,
      body,
      failOnStatusCode: false
    }).then(response => {
      if (response.status === 200) {
        this.logToPipeline(`Created user email: ${this.generatedUserEmail}`)
        writeRuntimeUser()
        return
      }

      cy.request({
        method: 'POST',
        url: `${this.url}/api/users/${encodeURIComponent(this.generatedUserEmail)}`,
        body,
        failOnStatusCode: false
      }).then(fallbackResponse => {
        expect(fallbackResponse.status).to.eq(200)
        this.logToPipeline(`Created user email: ${this.generatedUserEmail}`)
        writeRuntimeUser()
      })
    })
  }

  deleteInternalUser() {
    const filePath = 'cypress/fixtures/runtime/user.json'

    // The runtime/user.json file is initialised to `{}` on plugin startup
    // (see cypress.config.ts), so cy.readFile here is guaranteed to succeed
    // even when no user has been created in the spec. This lets us drop the
    // previous cy.task('fileExists', ...) probe — that probe was the most
    // fragile lifecycle call here because it ran first inside AfterAll, when
    // the Cypress command queue is most likely to have been torn down under
    // parallel load. cy.readFile is a first-class Cypress command and is
    // safe in AfterAll because it always re-opens the queue itself.
    cy.readFile(filePath, { log: false }).then(user => {
      if (!user || !user.email) {
        this.logToPipeline('No user to delete, skipping')
        return
      }

      cy.request({
        method: 'DELETE',
        url: `${this.url}/api/internal/users`,
        body: { email: user.email },
        failOnStatusCode: false
      }).then(response => {
        this.logToPipeline(`Delete response status: ${response.status}`)

        if (response.status === 200 || response.status === 204) {
          this.logToPipeline(`Deleted user email: ${user.email}`)
          // Reset the runtime file to `{}` instead of unlinking via
          // cy.task('deleteFile',...). cy.writeFile is a first-class Cypress
          // command that works in any lifecycle context, and resetting (vs
          // unlinking) keeps the file present so the next spec's
          // deleteInternalUser can read it without an existence probe.
          cy.writeFile(filePath, {}, { log: false })
          return
        }

        cy.request({
          method: 'DELETE',
          url: `${this.url}/api/users/${encodeURIComponent(user.email)}`,
          failOnStatusCode: false
        }).then(fallbackResponse => {
          this.logToPipeline(`Delete response status: ${fallbackResponse.status}`)

          if (fallbackResponse.status === 200 || fallbackResponse.status === 204) {
            this.logToPipeline(`Deleted user email: ${user.email}`)
            cy.writeFile(filePath, {}, { log: false })
          } else {
            this.logToPipeline('User deletion failed or already deleted')
          }
        })
      })
    })
  }
}

export default APIHelper
