import { describe, expect, it } from 'vitest'
import { DOMAIN_TYPOS, emailDomain, isGmailAddress, suggestEmail } from './emailHints'

describe('suggestEmail', () => {
  it('corrects the documented common typos', () => {
    expect(suggestEmail('someone@gmial.com')).toBe('someone@gmail.com')
    expect(suggestEmail('someone@gamil.com')).toBe('someone@gmail.com')
    expect(suggestEmail('someone@gmail.con')).toBe('someone@gmail.com')
    expect(suggestEmail('someone@yaho.com')).toBe('someone@yahoo.com')
    expect(suggestEmail('someone@hotnail.com')).toBe('someone@hotmail.com')
    expect(suggestEmail('someone@outlok.com')).toBe('someone@outlook.com')
  })

  it('is case-insensitive and trims whitespace', () => {
    expect(suggestEmail('  Someone@GMIAL.Com ')).toBe('someone@gmail.com')
    expect(suggestEmail('Someone@HotNail.COM')).toBe('someone@hotmail.com')
  })

  it('finds near-miss provider domains by edit distance', () => {
    expect(suggestEmail('a@homail.com')).toBe('a@hotmail.com')
    expect(suggestEmail('a@outlok.co')).toBe('a@outlook.com')
    expect(suggestEmail('a@hotmial.com')).toBe('a@hotmail.com')
  })

  it('never suggests for correct provider addresses', () => {
    expect(suggestEmail('a@gmail.com')).toBeNull()
    expect(suggestEmail('a@yahoo.com')).toBeNull()
    expect(suggestEmail('a@hotmail.com')).toBeNull()
    expect(suggestEmail('a@proton.me')).toBeNull()
  })

  it('leaves intentional custom domains alone', () => {
    expect(suggestEmail('staff@cctsrc.org')).toBeNull()
    expect(suggestEmail('hello@example.co.uk')).toBeNull()
    expect(suggestEmail('info@my-company.com')).toBeNull()
  })

  it('returns null for incomplete or invalid input', () => {
    expect(suggestEmail('')).toBeNull()
    expect(suggestEmail('someone')).toBeNull()
    expect(suggestEmail('someone@gmial')).toBeNull()
    expect(suggestEmail('someone@')).toBeNull()
    expect(suggestEmail('@gmail.com')).toBeNull()
    expect(suggestEmail('two words@gmail.com')).toBeNull()
  })

  it('keeps the local part when correcting', () => {
    expect(suggestEmail('first.last+tag@gamil.com')).toBe('first.last+tag@gmail.com')
  })

  it('exposes its typo table for review', () => {
    expect(DOMAIN_TYPOS['gmial.com']).toBe('gmail.com')
    expect(DOMAIN_TYPOS['outlok.com']).toBe('outlook.com')
  })
})

describe('emailDomain', () => {
  it('returns the lowercased domain', () => {
    expect(emailDomain('Someone@Gmail.COM')).toBe('gmail.com')
    expect(emailDomain('no-domain')).toBe('')
  })
})

describe('isGmailAddress', () => {
  it('matches gmail and googlemail, any case', () => {
    expect(isGmailAddress('someone@gmail.com')).toBe(true)
    expect(isGmailAddress('Someone@Gmail.com')).toBe(true)
    expect(isGmailAddress('someone@googlemail.com')).toBe(true)
    expect(isGmailAddress('someone@GOOGLEMAIL.COM')).toBe(true)
  })

  it('rejects other providers and malformed input', () => {
    expect(isGmailAddress('someone@yahoo.com')).toBe(false)
    expect(isGmailAddress('someone@gmail.com.mx')).toBe(false)
    expect(isGmailAddress('someone@gmail.com ')).toBe(true)
    expect(isGmailAddress('not-an-email')).toBe(false)
    expect(isGmailAddress('')).toBe(false)
  })
})
