/**
 * UserActivityWidget Selectors
 */

export const UserActivityWidgetSelectors = {
  /** Root container */
  container: 'user-activity-widget',

  /** Section title */
  title: 'user-activity-widget--title',

  /** Shared data-testid for each stat card (pair with data-testid-key to target a specific card) */
  statCard: 'user-activity-widget--stat-card',

  /** User logins stat card key */
  userLoginKey: 'user-activity-widget--user-login',

  /** User logins count (testIdKey) */
  userLoginCountKey: 'user-activity-widget--user-login-count',

  /** Claims viewed stat card key */
  claimsViewedKey: 'user-activity-widget--claims-viewed',

  /** Claims viewed count (testIdKey) */
  claimsViewedCountKey: 'user-activity-widget--claims-viewed-count',

  /** 837 files downloaded stat card key */
  file837DownloadedKey: 'user-activity-widget--file-837-downloaded',

  /** 837 files downloaded count (testIdKey) */
  file837DownloadedCountKey: 'user-activity-widget--file-837-downloaded-count',

  /** Shared data-testid for all trend badges in this widget */
  trendBadge: 'user-activity-widget--trend-badge',

  /** Trend badge key for user logins */
  userLoginTrendKey: 'user-activity-widget--user-login-trend',

  /** Trend badge key for claims viewed */
  claimsViewedTrendKey: 'user-activity-widget--claims-viewed-trend',

  /** Trend badge key for 837 files downloaded */
  file837DownloadedTrendKey: 'user-activity-widget--file-837-downloaded-trend'
} as const
