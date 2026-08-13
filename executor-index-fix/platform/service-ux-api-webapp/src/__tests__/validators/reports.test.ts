import {
  createReportSchema,
  updateReportSchema
} from '../../validators/reports'

describe('createReportSchema', () => {
  const baseData = {
    report_name: 'Monthly Report',
    url: 'https://example.com/report',
    recipients: ['user@example.com'],
    frequency: 'monthly',
    time: '09:00',
    time_zone: 'America/New_York',
    retention_days: 7
  }

  it('validates a complete monthly report config', async () => {
    const result = await createReportSchema.validateAsync(baseData)
    expect(result.frequency).toBe('monthly')
  })

  it('requires day_of_week for weekly frequency and capitalizes it', async () => {
    const result = await createReportSchema.validateAsync({
      ...baseData,
      frequency: 'weekly',
      day_of_week: 'monday'
    })
    expect(result.day_of_week).toBe('Monday')
  })

  it('fails if day_of_week is missing for weekly', async () => {
    await expect(
      createReportSchema.validateAsync({
        ...baseData,
        frequency: 'bi-weekly'
      })
    ).rejects.toThrow(/"day_of_week".*required/)
  })

  it('fails if retention_days is zero or negative', async () => {
    await expect(
      createReportSchema.validateAsync({
        ...baseData,
        retention_days: 0
      })
    ).rejects.toThrow(/"retention_days" must be greater than or equal to 1/)
  })

  it('fails if time format is invalid', async () => {
    await expect(
      createReportSchema.validateAsync({
        ...baseData,
        time: '25:00'
      })
    ).rejects.toThrow(/fails to match the required pattern/)
  })

  it('fails if time_zone is invalid', async () => {
    await expect(
      createReportSchema.validateAsync({
        ...baseData,
        time_zone: 'Mars/Phobos'
      })
    ).rejects.toThrow(/"time_zone" must be one of/)
  })

  it('fails if required fields are missing', async () => {
    await expect(createReportSchema.validateAsync({})).rejects.toThrow()
  })

  it('forbids day_of_week when frequency is daily', async () => {
    await expect(
      createReportSchema.validateAsync({
        ...baseData,
        frequency: 'daily',
        day_of_week: 'Monday'
      })
    ).rejects.toThrow(/"day_of_week" is not allowed/)
  })

  it('normalizes frequency case to lowercase', async () => {
    const result = await createReportSchema.validateAsync({
      ...baseData,
      frequency: 'MONTHLY'
    })
    expect(result.frequency).toBe('monthly')
  })

  it('normalizes day_of_week to capitalized', async () => {
    const result = await createReportSchema.validateAsync({
      ...baseData,
      frequency: 'weekly',
      day_of_week: 'sunday'
    })
    expect(result.day_of_week).toBe('Sunday')
  })

  it('forbids secret_token in creation', async () => {
    await expect(
      createReportSchema.validateAsync({
        ...baseData,
        secret_token: 'abc123'
      })
    ).rejects.toThrow(/"secret_token" is not allowed/)
  })

  it('forbids report_url in creation', async () => {
    await expect(
      createReportSchema.validateAsync({
        ...baseData,
        report_url: 'https://example.com/report/123'
      })
    ).rejects.toThrow(/"report_url" is not allowed/)
  })
})

describe('updateReportSchema', () => {
  it('allows partial update with valid single field', async () => {
    const result = await updateReportSchema.validateAsync({
      report_name: 'Updated Report'
    })
    expect(result.report_name).toBe('Updated Report')
  })

  it('requires at least one field', async () => {
    await expect(updateReportSchema.validateAsync({})).rejects.toThrow(
      /must have at least 1 key/
    )
  })

  it('requires day_of_week if frequency is weekly', async () => {
    await expect(
      updateReportSchema.validateAsync({
        frequency: 'weekly'
      })
    ).rejects.toThrow(/"day_of_week" is required/)
  })

  it('auto-lowers frequency and capitalizes day_of_week', async () => {
    const result = await updateReportSchema.validateAsync({
      frequency: 'WEEKLY',
      day_of_week: 'friday'
    })
    expect(result.frequency).toBe('weekly')
    expect(result.day_of_week).toBe('Friday')
  })

  it('validates optional time_zone', async () => {
    const result = await updateReportSchema.validateAsync({
      time_zone: 'America/New_York'
    })
    expect(result.time_zone).toBe('America/New_York')
  })

  it('fails if day_of_week is present but frequency is not weekly/bi-weekly', async () => {
    await expect(
      updateReportSchema.validateAsync({
        frequency: 'monthly',
        day_of_week: 'Monday'
      })
    ).rejects.toThrow(
      /"day_of_week" is only allowed when frequency is weekly or bi-weekly/
    )
  })

  it('allows day_of_week only when frequency is weekly or bi-weekly', async () => {
    const result = await updateReportSchema.validateAsync({
      frequency: 'bi-weekly',
      day_of_week: 'thursday'
    })
    expect(result.day_of_week).toBe('Thursday')
  })

  it('accepts multiple optional fields in a valid update', async () => {
    const result = await updateReportSchema.validateAsync({
      report_name: 'Updated',
      time: '13:45',
      recipients: ['updated@example.com']
    })
    expect(result.report_name).toBe('Updated')
    expect(result.time).toBe('13:45')
  })

  it('fails when time format is incorrect', async () => {
    await expect(
      updateReportSchema.validateAsync({
        time: '9:99'
      })
    ).rejects.toThrow(/fails to match the required pattern/)
  })

  it('fails if retention_days is negative in update', async () => {
    await expect(
      updateReportSchema.validateAsync({
        retention_days: -10
      })
    ).rejects.toThrow(/must be greater than or equal to 1/)
  })

  it('fails when time_zone is invalid', async () => {
    await expect(
      updateReportSchema.validateAsync({
        time_zone: 'Atlantis/Nowhere'
      })
    ).rejects.toThrow(/"time_zone" must be one of/)
  })
})
