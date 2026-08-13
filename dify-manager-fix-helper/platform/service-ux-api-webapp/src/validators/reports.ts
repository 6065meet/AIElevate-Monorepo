import Joi from 'joi'

export const timeZoneList: string[] =
  typeof (Intl as any).supportedValuesOf === 'function'
    ? (Intl as any).supportedValuesOf('timeZone')
    : []

export const timePattern = /^([01]\d|2[0-3]):([0-5]\d)$/

export const toLower = (val: string) => val.toLowerCase()

export const capitalize = (str: string) =>
  str.charAt(0).toUpperCase() + str.slice(1).toLowerCase()

export const validateUpdateFrequencyLogic = (value: any, helpers: any) => {
  const freq = value.frequency?.toLowerCase()
  const hasDay = 'day_of_week' in value

  if ((freq === 'weekly' || freq === 'bi-weekly') && !hasDay) {
    return helpers.error('any.day_of_week_required')
  }

  if (freq && !['weekly', 'bi-weekly'].includes(freq) && hasDay) {
    return helpers.error('any.day_of_week_forbidden')
  }

  return value
}

export const createReportSchema = Joi.object({
  report_name: Joi.string().required(),
  url: Joi.string().uri().required(),
  recipients: Joi.array().items(Joi.string().email()).min(1).required(),
  frequency: Joi.string()
    .valid('daily', 'weekly', 'monthly', 'quarterly', 'bi-weekly')
    .insensitive()
    .required()
    .custom(toLower),
  day_of_week: Joi.alternatives().conditional('frequency', {
    is: Joi.string().valid('weekly', 'bi-weekly').insensitive(),
    // biome-ignore lint/suspicious/noThenProperty: Joi validation library requires 'then' property
    then: Joi.string()
      .valid(
        'Monday',
        'Tuesday',
        'Wednesday',
        'Thursday',
        'Friday',
        'Saturday',
        'Sunday'
      )
      .insensitive()
      .required()
      .custom(capitalize),
    otherwise: Joi.forbidden()
  }),
  time: Joi.string().pattern(timePattern).required(),
  time_zone: Joi.string()
    .valid(...timeZoneList)
    .required(),
  retention_days: Joi.number().integer().min(1).required()
})

export const updateReportSchema = Joi.object({
  report_name: Joi.string(),
  url: Joi.string().uri(),
  recipients: Joi.array().items(Joi.string().email()).min(1),
  frequency: Joi.string()
    .valid('daily', 'weekly', 'monthly', 'quarterly', 'bi-weekly')
    .insensitive()
    .custom(toLower),
  day_of_week: Joi.string()
    .valid(
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday'
    )
    .insensitive()
    .custom(capitalize)
    .optional(),
  time: Joi.string().pattern(timePattern),
  time_zone: Joi.string().valid(...timeZoneList),
  retention_days: Joi.number().integer().min(1),
  report_url: Joi.string().uri()
})
  .min(1)
  .custom(validateUpdateFrequencyLogic)
  .messages({
    'any.day_of_week_required':
      '"day_of_week" is required when frequency is weekly or bi-weekly',
    'any.day_of_week_forbidden':
      '"day_of_week" is only allowed when frequency is weekly or bi-weekly'
  })
