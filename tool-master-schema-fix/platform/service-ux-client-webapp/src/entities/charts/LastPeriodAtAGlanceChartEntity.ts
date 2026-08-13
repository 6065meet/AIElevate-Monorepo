import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'
import { ChartDataBaseEntity } from './ChartDataBaseEntity'
import type { SingleSeriesChartValue } from './SingleSeriesChartValue'

type WidgetData = NonNullable<
  EmailDigestDomain.EmailDigestReportsPublicReportDetails['report_data']
>['last_period_at_a_glance']
type WidgetPayload = NonNullable<WidgetData>
type WidgetDataPayload = NonNullable<WidgetPayload['data']>

/**
 * Adapts the last_period_at_a_glance widget points into a ChartDataBaseEntity
 * so they can be consumed by the shared <Chart /> component.
 */
export class LastPeriodAtAGlanceChartEntity extends ChartDataBaseEntity {
  private readonly _points: WidgetDataPayload['points']

  constructor(data: WidgetDataPayload, i18nHelpers: I18nHelpers) {
    super(i18nHelpers)
    this._points = data.points
  }

  get length(): number {
    return this._points.length
  }

  getLabels(): string[] {
    return ['']
  }

  mapSingleSeriesChartData(): SingleSeriesChartValue[] {
    return this._points.map(point => {
      const date = new Date(point.date)
      return {
        key: this.i18n.t('common.dates.standard', { date }),
        tick: this.i18n.t('common.dates.monthAndDayNumeric', { date }),
        // Preserve the raw date string so Chart can distribute x-axis ticks
        // evenly across calendar time rather than by data-point index.
        dateKey: point.date,
        value: point.value
      }
    })
  }
}
