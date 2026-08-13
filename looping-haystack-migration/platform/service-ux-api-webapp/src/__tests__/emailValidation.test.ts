import { validateEmail } from '../lib/emailValidation'

// given the regex being used -- const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// <begin><one or more of anything NOT whitespace or @><@><one or more of anything not
const good_emails: string[] = [
  'user@example.com',
  'user2@example.com',
  'user_3@example.com',
  'user@anotherdomain.org'
]
const bad_emails: string[] = [
  '',
  '2',
  'bad',
  'bad@something',
  'bad@something.',
  '@@something.org',
  'bad@@something.org',
  'bad@something.@org',
  ' bad@something.org',
  'bad@ something.org',
  'bad@something@@org',
  'bad@something.org '
]
describe('testing email address syntax validation', () => {
  for (const email of good_emails) {
    test(`${email} should result in true`, () => {
      expect(validateEmail(email)).toBe(true)
    })
  }

  for (const email of bad_emails) {
    test(`${email} should result in false`, () => {
      expect(validateEmail(email)).toBe(false)
    })
  }
  test('should throw an error for email addresses longer than 1000 characters', () => {
    const longEmail = `${'a'.repeat(1001)}@example.com`
    expect(() => validateEmail(longEmail)).toThrow('Email address is too long')
  })
})
