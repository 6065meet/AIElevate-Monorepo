// https://mailtrap.io/blog/javascript-email-validation/
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateEmail(email: string): boolean {
  if (email.length > 1000) {
    throw new Error('Email address is too long')
  }
  return emailRegex.test(email)
}
