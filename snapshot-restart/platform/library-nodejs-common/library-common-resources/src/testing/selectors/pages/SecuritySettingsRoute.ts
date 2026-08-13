/**
 * Security Settings Route Selectors
 */
export const SecuritySettingsRouteSelectors = {
  /** Root container for the Security Settings route testid-key */
  containerKey: 'security-settings-route',

  /** Login Settings header testid-key */
  loginSettingsHeaderKey: 'security-settings-route--page-header',

  /** IP Allow List section */
  ipAllowList: {
    /** IP Allow List section container testid-key */
    sectionKey: 'security-settings-route--ip-allow-list-section',

    /** IP Allow List section title testid-key */
    titleKey: 'security-settings-route--ip-allow-list-title',

    /** IP Allow List section description testid-key */
    descriptionKey: 'security-settings-route--ip-allow-list-description',

    /** IP Allow List enable toggle testid-key */
    toggleKey: 'security-settings-route--ip-allow-list-toggle',

    /** IP Allow List form container testid-key */
    formContainerKey: 'security-settings-route--ip-allow-list-form-container',

    /** IP Allow List form row testid-key */
    formRowKey: 'security-settings-route--ip-allow-list-form-row',

    /** IP Allow List form row header testid-key */
    formRowHeaderKey: 'security-settings-route--ip-allow-list-form-row-header',

    /** IP Allow List form row subtitle testid-key */
    formRowSubtitleKey:
      'security-settings-route--ip-allow-list-form-row-subtitle',

    /** IP Allow List form section subtitle testid-key */
    formSectionSubtitleKey:
      'security-settings-route--ip-allow-list-form-section-subtitle',

    /** IP Allow List table testid-key */
    tableKey: 'security-settings-route--ip-allow-list-table',

    /** IP Allow List IP address column header testid-key */
    ipColumnHeaderKey:
      'security-settings-route--ip-allow-list-ip-column-header',

    /** IP Allow List description column header testid-key */
    descriptionColumnHeaderKey:
      'security-settings-route--ip-allow-list-description-column-header',

    /** IP Allow List add button testid-key */
    addButtonKey: 'security-settings-route--ip-allow-list-add-button',

    /** IP Allow List IP address field testid-key format */
    ipFieldKeyFormat: 'security-settings-route--ip-allow-list-ip-field-{index}',

    /** IP Allow List description field testid-key format */
    descriptionFieldKeyFormat:
      'security-settings-route--ip-allow-list-description-field-{index}',

    /** IP Allow List remove button testid-key format */
    removeButtonKeyFormat:
      'security-settings-route--ip-allow-list-remove-button-{index}'
  },

  /** Trusted Domain List section */
  trustedDomainList: {
    /** Trusted Domain List section container testid-key */
    sectionKey: 'security-settings-route--trusted-domain-list-section',

    /** Trusted Domain List section title testid-key */
    titleKey: 'security-settings-route--trusted-domain-list-title',

    /** Trusted Domain List section description testid-key */
    descriptionKey: 'security-settings-route--trusted-domain-list-description',

    /** Trusted Domain List enable toggle testid-key */
    toggleKey: 'security-settings-route--trusted-domain-list-toggle',

    /** Trusted Domain List form container testid-key */
    formContainerKey:
      'security-settings-route--trusted-domain-list-form-container',

    /** Trusted Domain List form row header testid-key */
    formRowHeaderKey:
      'security-settings-route--trusted-domain-list-form-row-header',

    /** Trusted Domain List form row subtitle testid-key */
    formRowSubtitleKey:
      'security-settings-route--trusted-domain-list-form-row-subtitle',

    /** Trusted Domain List form section subtitle testid-key */
    formSectionSubtitleKey:
      'security-settings-route--trusted-domain-list-form-section-subtitle',

    /** Trusted Domain List table testid-key */
    tableKey: 'security-settings-route--trusted-domain-list-table',

    /** Trusted Domain List domain column header testid-key */
    domainColumnHeaderKey:
      'security-settings-route--trusted-domain-list-domain-column-header',

    /** Trusted Domain List description column header testid-key */
    descriptionColumnHeaderKey:
      'security-settings-route--trusted-domain-list-description-column-header',

    /** Trusted Domain List add button testid-key */
    addButtonKey: 'security-settings-route--trusted-domain-list-add-button',

    /** Trusted Domain List domain field testid-key format */
    domainFieldKeyFormat:
      'security-settings-route--trusted-domain-list-domain-field-{index}',

    /** Trusted Domain List description field testid-key format */
    descriptionFieldKeyFormat:
      'security-settings-route--trusted-domain-list-description-field-{index}',

    /** Trusted Domain List remove button testid-key format */
    removeButtonKeyFormat:
      'security-settings-route--trusted-domain-list-remove-button-{index}'
  }
} as const
