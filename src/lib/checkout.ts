export type PaymentInput = {
  name: string
  email: string
  method: 'Card' | 'Bank transfer' | 'USSD'
  amount: number
}
export type PaymentResult = { ok: true; reference: string } | { ok: false; error: string }

export async function processPayment(order: PaymentInput): Promise<PaymentResult> {
  await new Promise(r => setTimeout(r, 1500))
  if (order.email.toLowerCase().includes('fail@')) {
    return { ok: false, error: 'Payment could not be completed. Please try again.' }
  }
  return { ok: true, reference: `LMN-${Date.now().toString(36).toUpperCase()}` }
}
