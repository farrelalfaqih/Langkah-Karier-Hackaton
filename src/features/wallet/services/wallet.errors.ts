export type BillingErrorCode =
  | 'PRODUCT_NOT_FOUND'
  | 'ORDER_NOT_FOUND'
  | 'ORDER_MISMATCH'
  | 'INSUFFICIENT_ANALYSIS_CREDITS'
  | 'VOUCHER_NOT_FOUND'
  | 'VOUCHER_UNAVAILABLE'
  | 'VOUCHER_ALREADY_REDEEMED'
  | 'VOUCHER_CODE_INVALID'
  | 'VOUCHER_CODE_ALREADY_EXISTS'

export class BillingError extends Error {
  constructor(public readonly code: BillingErrorCode, message: string) {
    super(message)
    this.name = 'BillingError'
  }
}
