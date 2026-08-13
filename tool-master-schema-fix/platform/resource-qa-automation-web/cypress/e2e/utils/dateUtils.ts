// --- helpers ---
const monthShort = (d: Date) => d.toLocaleString('en-US', { month: 'short' })

const y4 = (d: Date) => d.getFullYear()

export const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1)

export const endOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth() + 1, 0)

const fmtMYYYY = (d: Date) => `${monthShort(d)} ${y4(d)}`
const fmtDM = (d: Date) => `${monthShort(d)} ${String(d.getDate()).padStart(2, '0')}`

// --- main label builder ---
export function buildDateFilterLabels(todayInput?: Date) {
  const today = todayInput ?? new Date()

  const end7 = new Date(today)
  const start7 = new Date(today)
  start7.setDate(end7.getDate() - 6)

  const last7 = `Last 7 Days (${fmtDM(start7)} – ${fmtDM(end7)})`

  const som = startOfMonth(today)
  const eom = endOfMonth(today)
  const currMonth = `Current Month (${fmtMYYYY(today)})`

  const anyLastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 15)

  const solm = startOfMonth(anyLastMonth)
  const eolm = endOfMonth(anyLastMonth)
  const lastMonth = `Last Month (${fmtMYYYY(anyLastMonth)})`

  const qIndex = Math.floor(today.getMonth() / 3)

  const qStart = new Date(today.getFullYear(), qIndex * 3, 1)
  const qEnd = new Date(today.getFullYear(), qIndex * 3 + 3, 0)

  const currentQuarter = `Current Quarter (${monthShort(qStart)} – ${monthShort(qEnd)} ${y4(qEnd)})`

  let lqYear = today.getFullYear()
  let lqIdx = qIndex - 1

  if (lqIdx < 0) {
    lqIdx = 3
    lqYear -= 1
  }

  const lqStart = new Date(lqYear, lqIdx * 3, 1)
  const lqEnd = new Date(lqYear, lqIdx * 3 + 3, 0)

  const lastQuarter = `Last Quarter (${monthShort(lqStart)} – ${monthShort(lqEnd)} ${y4(lqEnd)})`

  return {
    last7,
    currMonth,
    lastMonth,
    currentQuarter,
    lastQuarter,
    som,
    eom,
    solm,
    eolm
  }
}

// --- formatting ---
export function formatTodayMMMdy(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }).format(date)
}

export function getTomorrowISOString(): string {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  return tomorrow.toISOString()
}

export function getTomorrowAriaLabel(): string {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)

  const month = String(tomorrow.getMonth() + 1).padStart(2, '0')
  const day = String(tomorrow.getDate()).padStart(2, '0')
  const year = tomorrow.getFullYear()

  return `${month}/${day}/${year}`
}

export function getTodayAriaLabel(): string {
  const tomorrow = new Date()
  tomorrow.getDate()

  const month = String(tomorrow.getMonth()).padStart(2, '0')
  const day = String(tomorrow.getDate()).padStart(2, '0')
  const year = tomorrow.getFullYear()

  return `${month}/${day}/${year}`
}

export function getYesterdayAriaLabel(): string {
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)

  const month = String(yesterday.getMonth() + 1).padStart(2, '0')
  const day = String(yesterday.getDate()).padStart(2, '0')
  const year = yesterday.getFullYear()

  return `${month}/${day}/${year}`
}

export function getDayBeforeYesterdayAriaLabel(): string {
  const dayBeforeYesterday = new Date()
  dayBeforeYesterday.setDate(dayBeforeYesterday.getDate() - 2)

  const month = String(dayBeforeYesterday.getMonth() + 1).padStart(2, '0')
  const day = String(dayBeforeYesterday.getDate()).padStart(2, '0')
  const year = dayBeforeYesterday.getFullYear()

  return `${month}/${day}/${year}`
}

// --- sorting helper (EXPORTED separately) ---
export const verifyDateColumnSorted = (selector: string, order: 'asc' | 'desc' = 'asc') => {
  cy.get(selector).then($elements => {
    const dates: number[] = []

    $elements.each((_, el) => {
      const text = Cypress.$(el).text().trim()

      if (!text) return

      const parts = text.split('/').map(Number)
      if (parts.length !== 3 || parts.some(isNaN)) return

      const [month, day, year] = parts

      const parsed = new Date(year, month - 1, day).getTime()
      dates.push(parsed)
    })

    const readableDates = dates.map(ts => new Date(ts).toLocaleDateString('en-US'))

    cy.log(`Dates captured: ${readableDates.join(', ')}`)

    for (let i = 0; i < dates.length - 1; i++) {
      if (order === 'asc') {
        expect(dates[i], `Row ${i} <= Row ${i + 1}`).to.be.at.most(dates[i + 1]) // allows equal
      } else {
        expect(dates[i], `Row ${i} >= Row ${i + 1}`).to.be.at.least(dates[i + 1]) // allows equal
      }
    }
  })
}
