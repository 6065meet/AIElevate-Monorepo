export const LoginRouteSelectors = {
  container: 'login-route',
  subRoute: 'login-sub-route',
  dialog: 'login-route-dialog',
  loadingAnimation: 'login-route-loading',
  alert: {
    container: 'login-route-alert',
    title: 'login-route-alert-title',
    message: 'login-route-alert-message',
    footer: 'login-route-alert-footer',
    supportLinkKey: 'login-alert-support-link',
    loginLinkKey: 'login-alert-login-link',
    reloadPageButtonKey: 'login-alert-reload-page'
  },
  loginMethods: {
    list: 'login-methods-list',
    buttonKey: 'login-method-button', // Used with method.id as suffix
    skeleton: 'login-methods-skeleton'
  },
  footer: {
    supportLinkKey: 'login-footer-support',
    documentationLinkKey: 'login-footer-documentation',
    companyWebsiteLinkKey: 'login-footer-company-website'
  }
} as const
