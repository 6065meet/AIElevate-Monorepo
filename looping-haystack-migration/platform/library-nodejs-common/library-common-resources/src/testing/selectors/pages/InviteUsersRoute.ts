/**
 * Invite Users Route Selectors
 */
export const InviteUsersRouteSelectors = {
  /** Root container for the Invite Users route testid-key */
  containerKey: 'invite-users-route',

  /** Page header testid-key */
  pageHeaderKey: 'invite-users-route--page-header',

  /** Email section */
  email: {
    /** Email section container testid-key */
    sectionKey: 'invite-users-route--email-section',

    /** Email section title testid-key */
    titleKey: 'invite-users-route--email-title',

    /** Email section description testid-key */
    descriptionKey: 'invite-users-route--email-description',

    /** Email subject input field testid-key */
    subjectInputKey: 'invite-users-route--email-subject-input',

    /** Message content textarea field testid-key */
    messageContentInputKey: 'invite-users-route--message-content-input',

    /** Message content character counter testid-key */
    messageContentCounterKey: 'invite-users-route--message-content-counter',

    /** Recipient emails textarea field testid-key */
    recipientEmailsInputKey: 'invite-users-route--recipient-emails-input',

    /** Recipient email info button testid-key */
    recipientEmailInfoButtonKey: 'invite-users-route--recipient-email-info-btn',

    /** Recipient emails counter testid-key */
    recipientEmailsCounterKey: 'invite-users-route--recipient-emails-counter',

    /** Invite button testid-key */
    inviteButtonKey: 'invite-users-route--invite-button'
  }
} as const
