import sgMail from '@sendgrid/mail'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { IEnvironment } from '@/src/environment/types'
import { appConfig } from '../config'
import { logger } from '../lib/logger'

// Shared SVG logo
const LOGO_SVG = `<svg width="152" height="56" viewBox="0 0 152 56" fill="none" xmlns="http://www.w3.org/2000/svg">
<g clip-path="url(#clip0_366_15407)">
<path d="M30.6211 16.2221C30.6211 15.6003 30.8683 15.0854 31.3726 14.6676C31.877 14.2499 32.4307 14.0361 33.034 14.0361C33.6372 14.0361 34.181 14.2499 34.6755 14.6676C35.1699 15.0854 35.4073 15.6197 35.4073 16.2609C35.4073 16.9021 35.16 17.3976 34.6755 17.8154C34.181 18.2331 33.6372 18.4469 33.034 18.4469C32.4307 18.4469 31.877 18.2331 31.3726 17.8154C30.8683 17.3976 30.6211 16.8633 30.6211 16.2221ZM30.809 21.8861H35.0315V37.5665H30.809V21.8861Z" fill="#1F22A2"/>
<path d="M52.0215 8.65381H56.244V37.5664H52.0215V8.65381Z" fill="#1F22A2"/>
<path d="M64.888 30.0175L73.2737 27.0641C73.2737 27.0641 72.621 25.8399 71.9881 25.2765C71.3553 24.7227 70.4949 24.4409 69.3874 24.4409C68.2799 24.4409 67.7261 24.6547 67.0438 25.0724C66.3614 25.4902 65.8275 26.0634 65.4418 26.792C65.0561 27.5207 64.8584 28.3659 64.8584 29.3277C64.8584 30.2895 64.8584 29.7163 64.8781 29.9009V30.0078L64.888 30.0175ZM65.7681 32.4852C66.1637 33.039 66.6482 33.4761 67.2317 33.8065C67.9634 34.2145 68.7941 34.4185 69.7236 34.4185C70.6532 34.4185 71.0092 34.3116 71.6124 34.0882C72.2156 33.8647 72.7792 33.5733 73.3132 33.1944L75.2415 36.2741C74.4109 36.789 73.5011 37.2068 72.5024 37.5177C71.5036 37.8286 70.5444 37.984 69.6148 37.984C67.7755 37.984 66.1834 37.6246 64.8386 36.9056C63.4937 36.1867 62.4653 35.1957 61.7632 33.9425C61.0611 32.6795 60.7051 31.2319 60.7051 29.6095C60.7051 27.987 61.1105 26.6074 61.9115 25.3445C62.7125 24.0815 63.8003 23.0808 65.1748 22.323C66.5493 21.5652 68.0623 21.196 69.7236 21.196C71.3849 21.196 73.7187 21.8178 75.1427 23.0711C76.5666 24.3146 77.516 26.0828 77.9906 28.3562L65.7088 32.4269L65.7681 32.5046V32.4852Z" fill="#1F22A2"/>
<path d="M139.568 30.0175L147.953 27.0641C147.953 27.0641 147.301 25.8399 146.668 25.2765C146.035 24.7227 145.175 24.4409 144.067 24.4409C142.96 24.4409 142.406 24.6547 141.723 25.0724C141.041 25.4902 140.507 26.0634 140.121 26.792C139.736 27.5207 139.538 28.3659 139.538 29.3277C139.538 30.2895 139.538 29.7163 139.558 29.9009V30.0078L139.568 30.0175ZM140.448 32.4852C140.843 33.039 141.328 33.4761 141.911 33.8065C142.643 34.2145 143.474 34.4185 144.403 34.4185C145.333 34.4185 145.689 34.3116 146.292 34.0882C146.895 33.8647 147.459 33.5733 147.993 33.1944L149.921 36.2741C149.091 36.789 148.181 37.2068 147.182 37.5177C146.183 37.8286 145.224 37.984 144.295 37.984C142.455 37.984 140.863 37.6246 139.518 36.9056C138.173 36.1867 137.145 35.1957 136.443 33.9425C135.741 32.6795 135.385 31.2319 135.385 29.6095C135.385 27.987 135.79 26.6074 136.591 25.3445C137.392 24.0815 138.48 23.0808 139.854 22.323C141.229 21.5652 142.742 21.196 144.403 21.196C146.065 21.196 148.398 21.8178 149.822 23.0711C151.246 24.3146 152.196 26.0828 152.67 28.3562L140.388 32.4269L140.448 32.5046V32.4852Z" fill="#1F22A2"/>
<path d="M88.3212 37.9451L79.1543 21.8955H84.1679L88.5585 30.853L92.514 21.8955H97.2705L88.519 37.9451H88.3311H88.3212Z" fill="#1F22A2"/>
<path d="M106.776 37.9841C105.263 37.9841 103.898 37.6732 102.682 37.0611C101.466 36.4393 100.497 35.5261 99.7944 34.302C99.0923 33.0779 98.7363 31.5623 98.7363 29.765C98.7363 27.9676 99.1022 26.4618 99.8538 25.1891C100.595 23.9164 101.574 22.9351 102.801 22.2453C104.017 21.5556 105.352 21.2058 106.786 21.2058C108.22 21.2058 109.555 21.507 110.484 22.0996C111.354 22.6534 112.056 23.3043 112.59 24.0427C112.63 24.101 112.897 21.915 112.897 21.915H116.823V37.5955H112.561V35.3027C112.561 35.3027 112.679 35.1666 112.393 35.497C112.106 35.8273 111.691 36.1965 111.147 36.5948C110.603 36.9931 109.98 37.3234 109.258 37.5955C108.546 37.8675 107.715 38.0035 106.786 38.0035L106.776 37.9841ZM107.943 34.5643C108.694 34.5643 109.387 34.438 110.019 34.1757C110.652 33.9134 111.176 33.5345 111.602 33.0293C112.027 32.5241 112.343 31.9217 112.541 31.232V27.8219C112.343 27.1807 112.007 26.6172 111.542 26.1315C111.077 25.6457 110.524 25.2765 109.881 25.0045C109.238 24.7325 108.546 24.5964 107.785 24.5964C107.023 24.5964 106.103 24.8102 105.372 25.2279C104.64 25.6457 104.066 26.2286 103.631 26.967C103.206 27.7053 102.988 28.5603 102.988 29.5221C102.988 30.4839 103.216 31.3097 103.671 32.0772C104.126 32.8447 104.719 33.447 105.461 33.8939C106.202 34.3408 107.023 34.5643 107.933 34.5643H107.943Z" fill="#1F22A2"/>
<path d="M124.169 14.9976H128.392V21.8954H132.545V25.1209H128.392V37.5758H124.169V25.1209H121.41V21.8954H124.169V14.9976Z" fill="#1F22A2"/>
<path d="M22.3539 0.201366L30.6802 10.3344H24.5888L22.344 8.03187L20.0993 10.3441H14.0078L22.3539 0.19165" fill="#EB5D29"/>
<path d="M16.5493 38.1977C15.0363 38.1977 13.6717 37.8868 12.4554 37.2747C11.2391 36.653 10.27 35.7397 9.56786 34.5156C8.86576 33.2915 8.50977 31.7759 8.50977 29.9786C8.50977 28.1813 8.87565 26.6754 9.62719 25.4027C10.3688 24.13 11.3478 23.1487 12.574 22.459C13.7904 21.7692 15.1253 21.4194 16.5592 21.4194C17.9931 21.4194 19.3281 21.7206 20.2576 22.3132C21.1278 22.867 21.8299 23.5179 22.3639 24.2563C22.4035 24.3146 22.6705 22.1286 22.6705 22.1286H26.5963V37.8091H22.3342V35.5163C22.3342 35.5163 22.4529 35.3803 22.1661 35.7106C21.8794 36.0409 21.464 36.4101 20.9201 36.8084C20.3763 37.2067 19.7533 37.5371 19.0314 37.8091C18.3194 38.0811 17.4888 38.2171 16.5592 38.2171L16.5493 38.1977ZM17.7261 34.7876C18.4776 34.7876 19.1698 34.6613 19.8027 34.399C20.4356 34.1367 20.9597 33.7578 21.3849 33.2526C21.8101 32.7474 22.1266 32.1451 22.3243 31.4553V28.0452C22.1266 27.404 21.7904 26.8405 21.3256 26.3548C20.8608 25.869 20.307 25.4998 19.6643 25.2278C19.0215 24.9558 18.3293 24.8198 17.5679 24.8198C16.8064 24.8198 15.8868 25.0335 15.155 25.4513C14.4232 25.869 13.8497 26.2519 13.4146 27.1903C12.9894 27.9287 12.7718 28.7836 12.7718 29.7454C12.7718 30.7072 12.9993 31.533 13.4541 32.3005C13.909 33.068 14.5023 33.6704 15.244 34.1173C15.9857 34.5642 16.8064 34.7876 17.7162 34.7876H17.7261Z" fill="#1F22A2"/>
<path d="M2.12323 42.6473H42.1529V8.58562H34.588L32.5509 5.98193H44.991V45.1927H-0.714844V5.98193H11.7252L9.68812 8.58562H2.12323V42.6473Z" fill="#FF9016"/>
</g>
<defs>
<clipPath id="clip0_366_15407">
<rect width="152" height="56" fill="white"/>
</clipPath>
</defs>
</svg>`

// Shared CSS styles
const EMAIL_STYLES = {
  table: `
    style="
      color: #000000;
      width: 600px;
      max-width: 600px;
      font-family: Arial, sans-serif;
      font-size: 16px;
      line-height: 24px;
      border-radius: 8px;
    "`,
  title: `
    style="
      display: block;
      font-size: 30px;
      font-weight: 500;
      line-height: 40px;
      letter-spacing: -0.225px;
      margin: 32px 0 24px 0;
      color: #000000;
    "`,
  paragraph: `
    style="
      margin: 0;
      color: #333333;
    "`,
  emailHighlight: `
    style="
      font-weight: 600;
    "`,
  code: `
    style="
      font-size: 30px;
      font-weight: 500;
      letter-spacing: 0.2px;
      margin: 16px 0 32px 0;
      color: #000000;
      display: block;
    "`,
  button: `
    style="
      display: inline-block;
      background-color: #7E67A7;
      color: #FFFFFF !important;
      font-size: 16px;
      font-weight: 600;
      text-decoration: none;
      padding: 12px 32px;
      border-radius: 6px;
    "`,
  footer: `
    style="
      border-top: 1px solid #D3D3D3;
      padding-top: 24px;
      font-size: 14px;
    "`,
  footerWrapper: `
    style="
      margin-top: 84px;
      padding-top: 84px;
    "`,
  link: `
    style="
      color: #000000;
      text-decoration: none;
    "`
}

// Shared footer HTML
const EMAIL_FOOTER = `
  <div ${EMAIL_STYLES.footerWrapper}>
    <div ${EMAIL_STYLES.footer}>
      <p style="margin: 0 0 8px 0;">
        Need Help? <a href="https://ailevate.com/support/" ${EMAIL_STYLES.link}>Contact Support</a>
      </p>
      <p style="margin: 0;">
        Discover more about Ailevate at <a href="https://docs.ailevate.com" ${EMAIL_STYLES.link}>https://docs.ailevate.com</a>
      </p>
    </div>
  </div>`

// Shared tracking settings
const EMAIL_TRACKING_SETTINGS = {
  clickTracking: {
    enable: false,
    enableText: false
  }
}
/**
 * Send a magic link email using SendGrid
 * @param email Recipient email address
 * @param magicLink The magic link URL
 * @param subject Email subject
 * @param code 6-digit code for login
 * @param expire_time Expiry time for the link
 * @returns Promise
 */
export async function sendMagicLinkEmail(
  environment: IEnvironment,
  email: string,
  magicLink: string,
  subject: string,
  code: string,
  expire_time: string
): Promise<void> {
  sgMail.setApiKey(appConfig.sendGrid.apiKey)

  const msg = {
    to: email,
    from: environment.appConfig.sendGrid.fromEmail,
    subject: subject,
    html: `
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" ${EMAIL_STYLES.table}>
        <tr>
          <td>
            ${LOGO_SVG}
          </td>
        </tr>
        <tr>
          <td ${EMAIL_STYLES.title}>
            Login to Ailevate Revenue Recovery
          </td>
        </tr>
        <tr>
          <td>
            <p ${EMAIL_STYLES.paragraph}>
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
            </p>
            <p ${EMAIL_STYLES.paragraph} style="margin-top: 4px;">
              The login link will expire in ${expire_time}.
            </p>
          </td>
        </tr>
        <tr>
          <td style="padding: 32px 0;">
            <a href="${magicLink}" target="_blank" ${EMAIL_STYLES.button}>
              Login
            </a>
          </td>
        </tr>
        <tr>
          <td>
            <p ${EMAIL_STYLES.paragraph}>
              Can't use the link? Enter a code instead:
            </p>
            <p ${EMAIL_STYLES.code}>
              ${code}
            </p>
          </td>
        </tr>
        <tr>
          <td>
            ${EMAIL_FOOTER}
          </td>
        </tr>
      </table>
    `,
    trackingSettings: EMAIL_TRACKING_SETTINGS
  }

  try {
    await sgMail.send(msg)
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
 * @param email Recipient email address
 * @param magicLink The magic link URL
 * @param subject Email subject
 * @returns Promise
 */
export async function sendOnboardingEmail(
  email: string,
  magicLink: string,
  subject: string
): Promise<void> {
  // Set the API key
  sgMail.setApiKey(appConfig.sendGrid.apiKey)

  // Create email content matching the Revenue Recovery invitation
  const msg = {
    to: email,
    from: appConfig.sendGrid.fromEmail,
    subject: subject,
    html: `
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" ${EMAIL_STYLES.table}>
        <tr>
          <td>
            ${LOGO_SVG}
          </td>
        </tr>
        <tr>
          <td ${EMAIL_STYLES.title}>
            You've been invited to Revenue Recovery
          </td>
        </tr>
        <tr>
          <td>
            <p ${EMAIL_STYLES.paragraph} style="margin-bottom: 24px;">
              You've been invited to access Revenue Recovery! Click on the button below to get started.
            </p>
            <p ${EMAIL_STYLES.paragraph} style="margin-bottom: 24px;">
              <strong>Revenue Recovery</strong> uses AI to identify and prepare your denied claims for resubmission - doing all the heavy lifting so your team can recover money with one-click approvals. Our AI analyzes denial patterns, pulls the right documentation, and queues up ready-to-submit claims that your staff simply reviews and approves.
            </p>
          </td>
        </tr>
        <tr>
          <td style="padding: 32px 0;">
            <a href="${magicLink}" target="_blank" ${EMAIL_STYLES.button}>
              Accept Invitation →
            </a>
          </td>
        </tr>
        <tr>
          <td>
            ${EMAIL_FOOTER}
          </td>
        </tr>
      </table>
    `,
    trackingSettings: {
      clickTracking: {
        enable: false, // disable click tracking
        enableText: false // also disable click tracking on text versions
      }
    }
  }

  try {
    await sgMail.send(msg)
    logger.info(`Magic link email sent to ${email}`)
    return Promise.resolve()
  } catch (error) {
    logger.error({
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
 * @param emails Array of recipient email addresses
 * @param subject Email subject line
 * @param message Custom message content
 * @returns Promise
 */
export async function sendInviteEmail(
  environment: IEnvironment,
  emails: string[],
  subject: string,
  message: string
): Promise<void> {
  sgMail.setApiKey(appConfig.sendGrid.apiKey)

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
            <td>
              ${LOGO_SVG}
            </td>
          </tr>
          <tr>
            <td ${EMAIL_STYLES.title}>
              ${subject}
            </td>
          </tr>
          <tr>
            <td>
              <p ${EMAIL_STYLES.paragraph}>
                ${message.replace(/\n/g, '<br>')}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding: 32px 0;">
              <a href="${LINK}" target="_blank" ${EMAIL_STYLES.button}>
                Start Configuration Setup →
              </a>
            </td>
          </tr>
          <tr>
            <td>
              <p ${EMAIL_STYLES.paragraph} style="margin-top: 24px; font-size: 14px; color: #666;">
                These credentials are temporary and will be deactivated once access is completed.
              </p>
            </td>
          </tr>
          <tr>
            <td>
              ${EMAIL_FOOTER}
            </td>
          </tr>
        </table>
      `,
      trackingSettings: EMAIL_TRACKING_SETTINGS
    }

    try {
      await sgMail.send(msg)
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

/** Send a reconnection email using SendGrid
 * @param email Platform admin email address
 * @param magicLink The magic link URL
 * @returns Promise
 */
export async function sendReconnectionEmail(
  environment: IEnvironment,
  email: string,
  magicLink: string
): Promise<void> {
  // Set the API key
  sgMail.setApiKey(environment.appConfig.sendGrid.apiKey)

  const msg = {
    to: email,
    from: environment.appConfig.sendGrid.fromEmail,
    subject: 'Reconnect Your Datastore Connection',
    html: `
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" ${EMAIL_STYLES.table}>
        <tr>
          <td>
            ${LOGO_SVG}
          </td>
        </tr>
        <tr>
          <td ${EMAIL_STYLES.title}>
            Reconnect Your Datastore Connection
          </td>
        </tr>
        <tr>
          <td>
            <p ${EMAIL_STYLES.paragraph} style="margin-bottom: 24px;">
              Hi,
            </p>
            <p ${EMAIL_STYLES.paragraph} style="margin-bottom: 24px;">
              Your Revenue Recovery connection was interrupted and your datastore is no longer connected. To keep your service running smoothly, please review your datastore parameters to reconnect as soon as possible.
            </p>
            <p ${EMAIL_STYLES.paragraph} style="margin-bottom: 24px;">
              Click the button below to reconnect your datastore connection:
            </p>
          </td>
        </tr>
        <tr>
          <td style="padding: 32px 0;">
            <a href="${magicLink}" target="_blank" ${EMAIL_STYLES.button}>
              Reconnect Now →
            </a>
          </td>
        </tr>
        <tr>
          <td>
            ${EMAIL_FOOTER}
          </td>
        </tr>
      </table>
    `,
    trackingSettings: {
      clickTracking: {
        enable: false, // disable click tracking
        enableText: false // also disable click tracking on text versions
      }
    }
  }

  try {
    await sgMail.send(msg)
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
