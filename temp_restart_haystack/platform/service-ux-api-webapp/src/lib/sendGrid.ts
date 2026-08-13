import * as fs from 'node:fs'
import * as path from 'node:path'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import type { IEnvironment } from '@/src/environment/types'

const PRODUCT_NAME = 'Revenue Recovery'

// Shared logo image attributes
const LOGO_IMG_ATTRS = {
  width: '191',
  alt: PRODUCT_NAME,
  style: 'display: block; width: 191px; max-width: 191px; height: auto;'
}

// Helper to create logo img tag
const createLogoImg = (cid: string) =>
  `<img src="cid:${cid}" alt="${LOGO_IMG_ATTRS.alt}" width="${LOGO_IMG_ATTRS.width}" style="${LOGO_IMG_ATTRS.style}" />`

const PRODUCT_LOGO_IMG = `
  <div>
    <!--[if !mso]><!-->
    <div class="light-img" style="display:block; mso-hide:all;">
      ${createLogoImg('product_logo_light')}
    </div>
    <div class="dark-img" style="display:none; mso-hide:all;">
      ${createLogoImg('product_logo_dark')}
    </div>
    <!--<![endif]-->
    <!--[if mso]>
    <table role="presentation" border="0" cellpadding="0" cellspacing="0">
      <tr>
        <td>
          ${createLogoImg('product_logo_light')}
        </td>
      </tr>
    </table>
    <![endif]-->
  </div>
  <style>
    @media (prefers-color-scheme: dark) {
      .light-img { display: none !important; }
      .dark-img { display: block !important; }
    }
  </style>
`

// Read and encode logo images once at module initialization for better performance
const LOGO_LIGHT_PATH = path.join(
  __dirname,
  '../../public/images/email_product_logo_light.png'
)
const LOGO_DARK_PATH = path.join(
  __dirname,
  '../../public/images/email_product_logo_dark.png'
)
const LOGO_LIGHT_BASE64 = fs.readFileSync(LOGO_LIGHT_PATH).toString('base64')
const LOGO_DARK_BASE64 = fs.readFileSync(LOGO_DARK_PATH).toString('base64')

// Shared CSS styles, recommended to be inline for better compatibility
const EMAIL_STYLES = {
  table:
    'style="color: #000000; width: 600px; max-width: 600px; font-family: Arial, sans-serif; font-size: 16px; line-height: 24px; border-radius: 8px;" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office"',
  cell: 'style="padding-bottom: 40px;"',
  title:
    'style="display: block; font-size: 30px; font-weight: 600; line-height: 40px; letter-spacing: -0.225px; color: #000000;"',
  emailHighlight: 'style="font-weight: 600;"',
  code: 'style="font-size: 30px; font-weight: 600; letter-spacing: 0.2px; margin-top: 16px; line-height: 130%; letter-spacing: -0.225px; color: #000000; display: block;"',
  buttonVml: (href: string, text: string) => `
    <!--[if mso]>
    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${href}" style="height:48px;v-text-anchor:middle;width:200px;" arcsize="13%" stroke="f" fillcolor="#EB5D29">
      <w:anchorlock/>
      <center style="color:#ffffff;font-family:Arial,sans-serif;font-size:16px;font-weight:bold;line-height:48px;text-decoration:none;mso-line-height-rule:exactly;">${text}</center>
    </v:roundrect>
    <![endif]-->
    <!--[if !mso]><!-->
    <a href="${href}" target="_blank" class="button" style="display: inline-block; background-color: #EB5D29; color: #FFFFFF !important; font-size: 16px; font-style: normal; font-weight: 700; line-height: 150%; text-decoration: none !important; padding: 12px 32px; border-radius: 6px; mso-line-height-rule: exactly;">${text}</a>
    <!--<![endif]-->
    <style>
      .button, .button:visited, .button:hover, .button:active {
        color: #FFFFFF !important;
        text-decoration: none !important;
      }
      .button:focus {
        color: #FFFFFF !important;
        text-decoration: none !important;
        outline: 2px solid #FFFFFF !important;
        outline-offset: 2px !important;
      }
      @media (prefers-color-scheme: light) {
        .button, .button:visited {
          background-color: #EB5D29 !important;
          color: #FFFFFF !important;
        }
      }
      @media (prefers-color-scheme: dark) {
        .button, .button:visited {
          background-color: #EB5D29 !important;
          color: #FFFFFF !important;
        }
      }
    </style>
  `,
  muted: 'style="opacity: 50%; font-size: 12px;"',
  footer:
    'style="border-top: 1px solid #D3D3D3; padding-top: 40px; font-size: 14px;"',
  footerWrapper: 'style="padding-top: 0px;"',
  link: 'style="color: #000000; text-decoration: none;"',
  linkContactSupport:
    'style="color: #000000; text-decoration: none; padding-left: 16px; font-weight: 700;"'
}

// Shared footer HTML
const EMAIL_FOOTER = `
  <div ${EMAIL_STYLES.footerWrapper}>
    <div ${EMAIL_STYLES.footer}>
      <div style="margin-bottom: 40px;">
        <strong>${PRODUCT_NAME}</strong> uses AI to identify and prepare your denied claims for resubmission - doing all the heavy lifting so your team can recover money with one-click approvals. Our AI analyzes denial patterns, pulls the right documentation, and queues up ready-to-submit claims that your staff simply reviews and approves.
      </div>
      <div ${EMAIL_STYLES.footerWrapper}>
        <div ${EMAIL_STYLES.footer}>
          <span>
            Need Help? <a href="https://ailevate.com/support/" ${EMAIL_STYLES.linkContactSupport}>Contact Support</a>
          </span>
          <p>
            Discover more about Ailevate at <a href="https://docs.ailevate.com" ${EMAIL_STYLES.link}>https://docs.ailevate.com</a>
          </p>
        </div>
      </div>`

// Shared tracking settings
const EMAIL_TRACKING_SETTINGS = {
  clickTracking: {
    enable: false, // disable click tracking
    enableText: false // also disable click tracking on text versions
  }
}

const EMAIL_DIGEST_REPORT_IMAGE_CID = 'email_digest_report_image'

type SendGridAttachment = {
  content: string
  filename: string
  type: string
  disposition: 'inline' | 'attachment'
  content_id?: string
}

/**
 * Retrieves the report image and formats it as an inline CID attachment.
 */
async function getInlineDigestReportImage(
  environment: IEnvironment,
  reportId: EmailDigestDomain.EmailDigestReportsSendEmailRequest['reportId'],
  accessToken: EmailDigestDomain.EmailDigestReportsSendEmailRequest['accessToken'],
  userContext: UserDomain.UserContext
): Promise<{
  imageTagSrc: string
  attachment: {
    content: string
    filename: string
    type: string
    disposition: 'inline'
    content_id: string
  }
}> {
  const imageBuffer =
    await environment.emailDigestController.getPublicReportImage(
      reportId,
      accessToken,
      userContext
    )

  return {
    imageTagSrc: `cid:${EMAIL_DIGEST_REPORT_IMAGE_CID}`,
    attachment: {
      content: imageBuffer.toString('base64'),
      filename: 'email-digest-report.png',
      type: 'image/png',
      disposition: 'inline',
      content_id: EMAIL_DIGEST_REPORT_IMAGE_CID
    }
  }
}

/**
 * Retrieves the report PDF and formats it as a standard email attachment.
 */
async function getDigestReportPdfAttachment(
  environment: IEnvironment,
  reportId: EmailDigestDomain.EmailDigestReportsSendEmailRequest['reportId'],
  accessToken: EmailDigestDomain.EmailDigestReportsSendEmailRequest['accessToken'],
  pdfFileName: string,
  userContext: UserDomain.UserContext
): Promise<SendGridAttachment | undefined> {
  try {
    const pdfBuffer =
      await environment.emailDigestController.getPublicReportPdf(
        reportId,
        accessToken,
        userContext
      )

    return {
      content: pdfBuffer.toString('base64'),
      filename: pdfFileName,
      type: 'application/pdf',
      disposition: 'attachment'
    }
  } catch (error) {
    environment.logger.error({
      message:
        'Failed to retrieve digest report PDF; continuing without PDF attachment',
      metadata: {
        reportId,
        error: getExceptionMessage(error)
      }
    })

    return undefined
  }
}

/**
 * Send email digest report emails and return per-recipient outcomes.
 */
export async function sendEmailDigestReport(
  environment: IEnvironment,
  params: EmailDigestDomain.EmailDigestReportsSendEmailRequest,
  userContext: UserDomain.UserContext
): Promise<{ successfulRecipients: string[]; failedRecipients: string[] }> {
  const { recipients, subject, reportTitle, reportId, accessToken } = params

  const reportUrl = `${environment.appConfig.clientWebappBaseUrl}/email-digest-report/${reportId}?access_token=${accessToken}`

  environment.mailService.setApiKey(environment.appConfig.sendGrid.apiKey)

  const digestReportImage = await getInlineDigestReportImage(
    environment,
    reportId,
    accessToken,
    userContext
  )
  const pdfFileName = `email-digest-report-${new Date().toISOString().slice(0, 10)}.pdf`
  const digestReportPdfAttachment = await getDigestReportPdfAttachment(
    environment,
    reportId,
    accessToken,
    pdfFileName,
    userContext
  )

  const successfulRecipients: string[] = []
  const failedRecipients: string[] = []

  for (const recipient of recipients) {
    const attachments: SendGridAttachment[] = [digestReportImage.attachment]

    if (digestReportPdfAttachment) {
      attachments.push(digestReportPdfAttachment)
    }

    const msg = {
      to: recipient,
      from: environment.appConfig.sendGrid.fromEmail,
      subject,
      html: `<a href="${reportUrl}" style="display:block"><img src="${digestReportImage.imageTagSrc}" alt="Open your full interactive ${reportTitle} report in the application." style="max-width:100%;display:block" /></a>`,
      attachments,
      trackingSettings: EMAIL_TRACKING_SETTINGS
    }

    try {
      await environment.mailService.send(msg)
      successfulRecipients.push(recipient)
      environment.logger.info(`Email digest report sent to ${recipient}`)
    } catch (error) {
      failedRecipients.push(recipient)
      environment.logger.error({
        message: `SendGrid Error sending digest report to ${recipient}: ${error instanceof Error ? error.message : String(error)}`,
        metadata: {
          code: (error as any).code,
          response: (error as any).response?.body?.errors
        }
      })
    }
  }

  return { successfulRecipients, failedRecipients }
}

/**
 * Send a magic link email using SendGrid
 */
export async function sendMagicLinkEmail(
  environment: IEnvironment,
  email: string,
  magicLink: string,
  subject: string,
  code: string,
  expire_time: string
): Promise<void> {
  environment.mailService.setApiKey(environment.appConfig.sendGrid.apiKey)

  const msg = {
    to: email,
    from: environment.appConfig.sendGrid.fromEmail,
    subject: subject,
    html: `
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" ${EMAIL_STYLES.table}>
        <tr>
          <td ${EMAIL_STYLES.cell}>
            ${PRODUCT_LOGO_IMG}
          </td>
        </tr>
        <tr>
          <td ${EMAIL_STYLES.cell}>
            <span ${EMAIL_STYLES.title}>
              Login to Ailevate ${PRODUCT_NAME}
            </span>
          </td>
        </tr>
        <tr>
          <td ${EMAIL_STYLES.cell}>
            Click the button below to securely log in with <span ${EMAIL_STYLES.emailHighlight}>${email
              .split('')
              .map(char =>
                char === '@'
                  ? '&#8203;@&#8203;'
                  : char === '.'
                    ? '&#8203;.&#8203;'
                    : `&#${char.charCodeAt(0)};`
              )
              .join('')}</span>
            <br />
            The login link will expire in ${expire_time}.
          </td>
        </tr>
        <tr>
          <td ${EMAIL_STYLES.cell}>
            ${EMAIL_STYLES.buttonVml(magicLink, 'Login')}
          </td>
        </tr>
        <tr>
          <td ${EMAIL_STYLES.cell}>
            Can't use the link? Enter a code instead:
            <br />
            <span ${EMAIL_STYLES.code}>
              ${code}
            </span>
          </td>
        </tr>
        <tr>
          <td ${EMAIL_STYLES.cell}>
            ${EMAIL_FOOTER}
          </td>
        </tr>
      </table>
    `,
    attachments: [
      {
        content: LOGO_LIGHT_BASE64,
        filename: 'email_product_logo.png',
        type: 'image/png',
        disposition: 'inline',
        content_id: 'product_logo_light'
      },
      {
        content: LOGO_DARK_BASE64,
        filename: 'email_product_logo_dark.png',
        type: 'image/png',
        disposition: 'inline',
        content_id: 'product_logo_dark'
      }
    ],
    trackingSettings: EMAIL_TRACKING_SETTINGS
  }

  try {
    await environment.mailService.send(msg)
    environment.logger.info(`Magic link email sent to ${email}`)
    return Promise.resolve()
  } catch (error) {
    environment.logger.error({
      message: `SendGrid Error Details: ${error instanceof Error ? error.message : String(error)}`,
      metadata: {
        code: (error as any).code,
        response: (error as any).response?.body?.errors
      }
    })
    return Promise.reject(error)
  }
}

/** Send an onboarding email using SendGrid
 */
export async function sendOnboardingEmail(
  environment: IEnvironment,
  email: string,
  magicLink: string,
  code: string,
  subject: string
): Promise<void> {
  // Set the API key
  environment.mailService.setApiKey(environment.appConfig.sendGrid.apiKey)

  const msg = {
    to: email,
    from: environment.appConfig.sendGrid.fromEmail,
    subject: subject,
    html: `
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" ${EMAIL_STYLES.table}>
        <tr>
          <td ${EMAIL_STYLES.cell}>
            ${PRODUCT_LOGO_IMG}
          </td>
        </tr>
        <tr>
          <td ${EMAIL_STYLES.cell}>
            <span ${EMAIL_STYLES.title}>
              Welcome to ${PRODUCT_NAME}!
            </span>
          </td>
        </tr>
        <tr>
          <td ${EMAIL_STYLES.cell}>
            Your instance of <strong>${PRODUCT_NAME}</strong> is now ready to access! To get started, please complete the onboarding process. This will guide you through the essential steps to set up your account and begin using the platform.
          </td>
        </tr>
        <tr>
          <td ${EMAIL_STYLES.cell}>
            Click the button below to begin your onboarding:
          </td>
        </tr>
        <tr>
          <td ${EMAIL_STYLES.cell}>
            ${EMAIL_STYLES.buttonVml(magicLink, 'Get Started →')}
          </td>
        </tr>
        <tr>
          <td ${EMAIL_STYLES.cell}>
            Can't use the link? Enter a code instead:
            <br />
            <span ${EMAIL_STYLES.code}>
              ${code}
            </span>
          </td>
        </tr>
        <tr>
          <td ${EMAIL_STYLES.cell}>
            We're excited to have you on board!
          </td>
        </tr>
        <tr>
          <td ${EMAIL_STYLES.cell}>
            Best regards,
            <br />
            The ${PRODUCT_NAME} Team
          </td>
        </tr>
        <tr>
          <td ${EMAIL_STYLES.cell}>
            ${EMAIL_FOOTER}
          </td>
        </tr>
      </table>
    `,
    attachments: [
      {
        content: LOGO_LIGHT_BASE64,
        filename: 'email_product_logo.png',
        type: 'image/png',
        disposition: 'inline',
        content_id: 'product_logo_light'
      },
      {
        content: LOGO_DARK_BASE64,
        filename: 'email_product_logo_dark.png',
        type: 'image/png',
        disposition: 'inline',
        content_id: 'product_logo_dark'
      }
    ],
    trackingSettings: EMAIL_TRACKING_SETTINGS
  }

  try {
    await environment.mailService.send(msg)
    environment.logger.info(`Magic link email sent to ${email}`)
    return Promise.resolve()
  } catch (error) {
    environment.logger.error({
      message: `SendGrid Error Details: ${error instanceof Error ? error.message : String(error)}`,
      metadata: {
        code: (error as any).code,
        response: (error as any).response?.body?.errors
      }
    })
    return Promise.reject(error)
  }
}

/**
 * Send invite emails to multiple users
 */
export async function sendInviteEmail(
  environment: IEnvironment,
  emails: string[],
  subject: string,
  message: string
): Promise<void> {
  environment.mailService.setApiKey(environment.appConfig.sendGrid.apiKey)

  const LINK = environment.appConfig.clientWebappRedirectUrl

  // Send emails to all recipients
  const emailPromises = emails.map(async email => {
    const msg = {
      to: email,
      from: environment.appConfig.sendGrid.fromEmail,
      subject: subject,
      html: `
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" ${EMAIL_STYLES.table}>
          <tr>
            <td ${EMAIL_STYLES.cell}>
              ${PRODUCT_LOGO_IMG}
            </td>
          </tr>
          <tr>
            <td ${EMAIL_STYLES.cell}>
              <span ${EMAIL_STYLES.title}>
                ${subject}
              </span>
            </td>
          </tr>
          <tr>
            <td ${EMAIL_STYLES.cell}>
              ${message.replace(/\n/g, '<br>')}
            </td>
          </tr>
          <tr>
            <td ${EMAIL_STYLES.cell}>
              ${EMAIL_STYLES.buttonVml(LINK, 'Accept Invitation →')}
            </td>
          </tr>
          <tr>
            <td ${EMAIL_STYLES.cell}>
              ${EMAIL_FOOTER}
            </td>
          </tr>
        </table>
      `,
      attachments: [
        {
          content: LOGO_LIGHT_BASE64,
          filename: 'email_product_logo.png',
          type: 'image/png',
          disposition: 'inline',
          content_id: 'product_logo_light'
        },
        {
          content: LOGO_DARK_BASE64,
          filename: 'email_product_logo_dark.png',
          type: 'image/png',
          disposition: 'inline',
          content_id: 'product_logo_dark'
        }
      ],
      trackingSettings: EMAIL_TRACKING_SETTINGS
    }

    try {
      await environment.mailService.send(msg)
      environment.logger.info(`Invite email sent to ${email}`)
    } catch (error) {
      environment.logger.error({
        message: `SendGrid Error sending to ${email}: ${error instanceof Error ? error.message : String(error)}`,
        metadata: {
          code: (error as any).code,
          response: (error as any).response?.body?.errors
        }
      })
      throw error
    }
  })

  await Promise.all(emailPromises)
  environment.logger.info(
    `Successfully sent invite emails to ${emails.length} recipients`
  )
}

/**
 * Send a reconnection email using SendGrid, when connection to ES has been lost.
 */
export async function sendReconnectionEmail(
  environment: IEnvironment,
  email: string,
  magicLink: string
): Promise<void> {
  // Set the API key
  environment.mailService.setApiKey(environment.appConfig.sendGrid.apiKey)

  const msg = {
    to: email,
    from: environment.appConfig.sendGrid.fromEmail,
    subject: 'Reconnect Your Datastore Connection',
    html: `
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" ${EMAIL_STYLES.table}>
        <tr>
          <td ${EMAIL_STYLES.cell}>
            ${PRODUCT_LOGO_IMG}
          </td>
        </tr>
        <tr>
          <td ${EMAIL_STYLES.cell}>
            <span ${EMAIL_STYLES.title}>
              Reconnect Your Datastore Connection
            </span>
          </td>
        </tr>
        <tr>
          <td ${EMAIL_STYLES.cell}>
            Your ${PRODUCT_NAME} connection was interrupted and your datastore is no longer connected. To keep your service running smoothly, please review your datastore parameters to reconnect as soon as possible.
          </td>
        </tr>
        <tr>
          <td ${EMAIL_STYLES.cell}>
            Click the button below to reconnect your datastore connection:
          </td>
        </tr>
        <tr>
          <td ${EMAIL_STYLES.cell}>
            ${EMAIL_STYLES.buttonVml(magicLink, 'Reconnect Now →')}
          </td>
        </tr>
        <tr>
          <td ${EMAIL_STYLES.cell}>
            ${EMAIL_FOOTER}
          </td>
        </tr>
      </table>
    `,
    attachments: [
      {
        content: LOGO_LIGHT_BASE64,
        filename: 'email_product_logo.png',
        type: 'image/png',
        disposition: 'inline',
        content_id: 'product_logo_light'
      },
      {
        content: LOGO_DARK_BASE64,
        filename: 'email_product_logo_dark.png',
        type: 'image/png',
        disposition: 'inline',
        content_id: 'product_logo_dark'
      }
    ],
    trackingSettings: EMAIL_TRACKING_SETTINGS
  }

  try {
    await environment.mailService.send(msg)
    environment.logger.info(`Reconnect email sent to ${email}`)
  } catch (error: any) {
    environment.logger.error({
      message: `SendGrid Error Details: ${getExceptionMessage(error)}`,
      metadata: {
        code: error.code,
        response: error.response?.body?.errors
      }
    })
    return Promise.reject(error)
  }
}
