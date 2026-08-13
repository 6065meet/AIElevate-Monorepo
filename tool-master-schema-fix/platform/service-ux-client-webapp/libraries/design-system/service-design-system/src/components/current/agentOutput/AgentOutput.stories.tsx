import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { AgentOutputDetail } from './AgentOutputDetail'
import type { AgentOutputData } from './types'

const sampleOutput: AgentOutputData = {
  analysis:
    'Under LCD L33950, ambulatory ECG monitoring is covered for specified arrhythmia diagnoses. The submitted I49.9 is not on the covered list.',
  details: [
    {
      label: 'Selected Policy',
      value: 'LCD L33950 — Ambulatory ECG Monitoring',
      link: 'https://www.cms.gov/medicare-coverage-database/view/lcd.aspx?lcdId=33950',
      link_label: 'Open policy'
    },
    { label: 'Unmatched Diagnosis Codes', value: 'I49.9', status: 'mismatch' },
    { label: 'CARC', value: 'CO-50', status: 'denied' },
    {
      label: 'RARC',
      value: 'N115',
      status: 'info',
      link: 'https://www.cms.gov/medicare-coverage-database/view/lcd.aspx?lcdId=33950',
      link_label: 'N115 reference'
    }
  ],
  recommendation_arguments: {
    supports: [
      'LCD L33950 lists I47.1 and I49.8 as covered indications for 93224.'
    ],
    against: [
      "Submitted diagnosis I49.9 is not in the policy's covered ICD-10 list."
    ]
  },
  evidence: [
    {
      source_name: 'LCD L33950',
      text: 'Ambulatory ECG monitoring (93224) is considered medically necessary for documented symptomatic arrhythmias.',
      link: 'https://www.cms.gov/medicare-coverage-database/view/lcd.aspx?lcdId=33950',
      link_label: 'LCD L33950 §II.A'
    }
  ]
}

const emptyOutput: AgentOutputData = {
  analysis: '   ',
  details: [],
  recommendation_arguments: { supports: [], against: [] },
  evidence: []
}

const meta = {
  component: AgentOutputDetail,
  parameters: { layout: 'padded' }
} satisfies Meta<typeof AgentOutputDetail>

export default meta

type Story = StoryObj<typeof meta>

const POLICY_URL =
  'https://www.cms.gov/medicare-coverage-database/view/lcd.aspx?lcdId=33950'

export const Populated: Story = {
  args: { output: sampleOutput },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // All four section titles render (from the English defaults).
    await expect(canvas.getByText('Summary')).toBeVisible()
    await expect(canvas.getByText('Details')).toBeVisible()
    await expect(canvas.getByText('Recommendation Arguments')).toBeVisible()
    await expect(canvas.getByText('Evidence')).toBeVisible()

    // Summary renders the prose analysis.
    await expect(
      canvas.getByText(/Under LCD L33950, ambulatory ECG monitoring is covered/)
    ).toBeVisible()

    // A status row (no link) renders a color-coded chip — "mismatch" -> error.
    const chip = canvas.getByText('I49.9').closest('[data-variant]')
    await expect(chip).not.toBeNull()
    await expect(chip).toHaveAttribute('data-variant', 'error')

    // CARC (denial code, no link) renders via DenialCodes — CO-series -> error.
    const carc = canvas.getByText('CO-50').closest('[data-variant]')
    await expect(carc).not.toBeNull()
    await expect(carc).toHaveAttribute('data-variant', 'error')

    // RARC (denial code + link): the code tag itself is the external link.
    const rarcLink = canvas.getByRole('link', { name: 'N115' })
    await expect(rarcLink).toHaveAttribute('target', '_blank')
    await expect(rarcLink).toHaveAttribute(
      'href',
      'https://www.cms.gov/medicare-coverage-database/view/lcd.aspx?lcdId=33950'
    )

    // Details link-only row renders a labeled external link, new tab, using the
    // padding-less inline-link variant so it sits flush in the cell.
    const policyLink = canvas.getByRole('link', { name: /Open policy/ })
    await expect(policyLink).toHaveAttribute('href', POLICY_URL)
    await expect(policyLink).toHaveAttribute('target', '_blank')
    await expect(policyLink).toHaveAttribute('data-variant', 'inline-link')
    await expect(policyLink).toHaveAttribute('data-subvariant', 'text')

    // For / Against argument labels render.
    await expect(canvas.getByText('For')).toBeVisible()
    await expect(canvas.getByText('Against')).toBeVisible()

    // Evidence card is itself the external link, opening in a new tab.
    const evidenceLink = canvas.getByRole('link', {
      name: 'LCD L33950 §II.A'
    })
    await expect(evidenceLink).toHaveAttribute('href', POLICY_URL)
    await expect(evidenceLink).toHaveAttribute('target', '_blank')
    await expect(
      within(evidenceLink).getByText(/medically necessary/)
    ).toBeVisible()
  }
}

export const EmptyStates: Story = {
  args: { output: emptyOutput },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getByText('No summary is available for this agent.')
    ).toBeVisible()
    await expect(
      canvas.getByText('No details are available for this agent.')
    ).toBeVisible()
    await expect(
      canvas.getByText(
        'No recommendation arguments are available for this agent.'
      )
    ).toBeVisible()
    await expect(
      canvas.getByText('No evidence is available for this agent.')
    ).toBeVisible()
  }
}
