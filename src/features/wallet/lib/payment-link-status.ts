export function isPaymentLinkExpired(order: { status: string; expiresAt: Date | string | null }, now = new Date()) {
  return order.status === 'pending' && order.expiresAt !== null && new Date(order.expiresAt).getTime() <= now.getTime()
}
