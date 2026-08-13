/**
 * Default Microsoft Entra ID configuration
 * Used as a template for creating the initial configuration
 */
export const DEFAULT_ENTRA_CONFIG = {
  name: 'Microsoft EntraID',
  description: 'Microsoft Entra ID authentication',
  active: true,
  type: 'login_method',
  protocol: 'OAuth',
  signup_enabled: false,
  auto_login: false,
  activate_new_account: false,
  sortId: 2,
  profiles: [],
  default_role_id: 'role_viewer'
}

/**
 * Default Email Magic Link configuration
 * Used as a template for creating the initial configuration
 */
export const DEFAULT_MAGICLINK_CONFIG = {
  name: 'Email',
  description: 'Use email for Magic Link',
  active: false,
  type: 'magiclink',
  protocol: 'Ailevate',
  signup_enabled: false,
  activate_new_account: false,
  sortId: 4,
  link_expiry_time: 300,
  email_subject: 'Login to Ailevate Revenue Recovery',
  default_role_id: 'role_contributor'
}

/**
 * Default SAML configuration
 * Used as a template for creating the initial configuration
 */
export const DEFAULT_SAML_CONFIG = {
  name: 'SAML',
  description: 'SAML-based Single Sign-On',
  active: false,
  type: 'login_method',
  protocol: 'SAML2',
  signup_enabled: false,
  auto_login: false,
  activate_new_account: false,
  sortId: 3,
  profiles: [],
  default_role_id: 'role_viewer',
  sign_outgoing_requests: false
}
