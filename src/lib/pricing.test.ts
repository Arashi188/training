import { describe, expect, it } from 'vitest'
import { coursePricing, formatCoursePrice, validatePricing } from './pricing'

describe('coursePricing', () => {
  it('defaults to Free when the new fields are missing (pre-migration rows)', () => {
    expect(coursePricing({})).toEqual({ isPaid: false, amount: 0, currency: 'NGN' })
    expect(coursePricing({ priceNGN: 12000 } as any)).toEqual({ isPaid: false, amount: 0, currency: 'NGN' })
  })

  it('reads paid pricing from the authoritative fields', () => {
    expect(coursePricing({ isPaid: true, priceAmount: 15000, currency: 'NGN' }))
      .toEqual({ isPaid: true, amount: 15000, currency: 'NGN' })
    expect(coursePricing({ isPaid: true, priceAmount: 19, currency: 'USD' }))
      .toEqual({ isPaid: true, amount: 19, currency: 'USD' })
  })

  it('forces amount to 0 for free courses and rejects bad values', () => {
    expect(coursePricing({ isPaid: false, priceAmount: 9999 }).amount).toBe(0)
    expect(coursePricing({ isPaid: true, priceAmount: Number.NaN }).amount).toBe(0)
    expect(coursePricing({ isPaid: true, priceAmount: 15000, currency: 'EUR' }).currency).toBe('NGN')
  })
})

describe('formatCoursePrice', () => {
  it('formats free courses as Free', () => {
    expect(formatCoursePrice({})).toBe('Free')
    expect(formatCoursePrice({ isPaid: false, priceAmount: 0 })).toBe('Free')
  })

  it('formats NGN prices with the naira symbol', () => {
    expect(formatCoursePrice({ isPaid: true, priceAmount: 15000, currency: 'NGN' })).toMatch(/₦15,000/)
  })

  it('formats USD prices in dollars', () => {
    expect(formatCoursePrice({ isPaid: true, priceAmount: 19, currency: 'USD' })).toBe('$19.00')
  })
})

describe('validatePricing', () => {
  it('accepts a free course with zero price', () => {
    expect(validatePricing({ isPaid: false, priceAmount: 0, currency: 'NGN' }).ok).toBe(true)
  })

  it('rejects a paid course without a positive price', () => {
    const zero = validatePricing({ isPaid: true, priceAmount: 0, currency: 'NGN' })
    expect(zero.ok).toBe(false)
    expect(zero.errors.priceAmount).toBeTruthy()
    const negative = validatePricing({ isPaid: true, priceAmount: -5, currency: 'NGN' })
    expect(negative.ok).toBe(false)
    const blank = validatePricing({ isPaid: true, priceAmount: '', currency: 'NGN' })
    expect(blank.ok).toBe(false)
  })

  it('rejects unsupported currencies', () => {
    const res = validatePricing({ isPaid: true, priceAmount: 10, currency: 'EUR' })
    expect(res.ok).toBe(false)
    expect(res.errors.currency).toBeTruthy()
  })

  it('accepts paid NGN and USD prices', () => {
    expect(validatePricing({ isPaid: true, priceAmount: 15000, currency: 'NGN' }).ok).toBe(true)
    expect(validatePricing({ isPaid: true, priceAmount: 19.99, currency: 'USD' }).ok).toBe(true)
    expect(validatePricing({ isPaid: true, priceAmount: 10, currency: 'usd' }).ok).toBe(true)
  })
})
