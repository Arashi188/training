import { readAdmin } from '../lib/admin/store'

export type CouponDef = { code: string; label: string; kind: 'percent' | 'flat' | 'free'; value: number; min?: number; expired?: boolean }

export const coupons: CouponDef[] = [
  { code: 'WELCOME20', label: '20% off your cart', kind: 'percent', value: 0.2 },
  { code: 'LEARN5K', label: '₦5,000 off (min ₦20,000)', kind: 'flat', value: 5000, min: 20000 },
  { code: 'FREE100', label: '100% off your cart', kind: 'free', value: 1 },
  { code: 'EXPIRED10', label: 'Expired', kind: 'percent', value: 0.1, expired: true },
]

export function validateCoupon(raw: string, subtotal: number) {
  const code = raw.trim().toUpperCase()
  if (!code) return { ok: false as const, error: 'Enter a coupon code.' }
  const def = coupons.find(c => c.code === code)
  if (!def) return { ok: false as const, error: 'Invalid coupon code.' }
  // Admin panel can deactivate/activate coupons (stored in the admin store);
  // an explicit override takes precedence over the static `expired` flag.
  const override = readAdmin().couponOverrides[code]
  const isExpired = override ? !!override.expired : !!def.expired
  if (isExpired) return { ok: false as const, error: 'This coupon has expired.' }
  if (def.min && subtotal < def.min) return { ok: false as const, error: `Minimum cart total is ₦${def.min.toLocaleString('en-NG')}.` }
  return { ok: true as const, coupon: { code: def.code, label: def.label, kind: def.kind, value: def.value } }
}
