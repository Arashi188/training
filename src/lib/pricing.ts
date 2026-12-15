import { formatNGN } from './format'

/** Supported price currencies (DB CHECK: courses_currency_check). */
export const PRICE_CURRENCIES = ['NGN', 'USD'] as const
export type PriceCurrency = (typeof PRICE_CURRENCIES)[number]

export type CoursePricing = {
  isPaid: boolean
  amount: number
  currency: PriceCurrency
}

/**
 * Resolve a course's pricing. New fields (`isPaid`/`priceAmount`/`currency`)
 * are authoritative; missing/undefined ⇒ Free — which is also the DB default
 * for every row that predates the pricing migration.
 */
export function coursePricing(course: {
  isPaid?: boolean
  priceAmount?: number
  currency?: string
}): CoursePricing {
  const isPaid = course.isPaid === true
  const currency: PriceCurrency = course.currency === 'USD' ? 'USD' : 'NGN'
  const amount = typeof course.priceAmount === 'number' && Number.isFinite(course.priceAmount)
    ? course.priceAmount
    : 0
  return { isPaid, amount: isPaid ? amount : 0, currency }
}

/** Human-readable price: "Free" for free courses, else "₦15,000" / "$19.00". */
export function formatCoursePrice(course: {
  isPaid?: boolean
  priceAmount?: number
  currency?: string
}): string {
  const pricing = coursePricing(course)
  if (!pricing.isPaid || pricing.amount <= 0) return 'Free'
  if (pricing.currency === 'USD') {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(pricing.amount)
  }
  return formatNGN(pricing.amount)
}

/** Validation result for the admin Pricing section. */
export type PricingValidation = { ok: boolean; errors: { priceAmount?: string; currency?: string } }

/**
 * Validate pricing inputs. Paid courses require a positive amount and a
 * supported currency; free courses must have amount 0 (forced on save).
 */
export function validatePricing(input: {
  isPaid: boolean
  priceAmount: number | string
  currency: string
}): PricingValidation {
  const errors: PricingValidation['errors'] = {}
  const currency = String(input.currency || '').toUpperCase()
  if (!PRICE_CURRENCIES.includes(currency as PriceCurrency)) {
    errors.currency = 'Choose NGN or USD.'
  }
  const amount = typeof input.priceAmount === 'number' ? input.priceAmount : Number(String(input.priceAmount).trim())
  if (input.isPaid) {
    if (!Number.isFinite(amount) || amount <= 0) {
      errors.priceAmount = 'Paid courses need a price greater than 0.'
    } else if (amount > 99999999.99) {
      errors.priceAmount = 'Price is too large.'
    }
  } else if (Number.isFinite(amount) && amount !== 0) {
    errors.priceAmount = 'Free courses must have a price of 0.'
  }
  return { ok: Object.keys(errors).length === 0, errors }
}
