export function availableCreditQuantity(input: {
  quantity: number
  reservedQuantity: number
  consumedQuantity: number
}) {
  const values = [input.quantity, input.reservedQuantity, input.consumedQuantity]
  if (values.some((value) => !Number.isSafeInteger(value) || value < 0)) {
    throw new Error('Jumlah kredit harus berupa bilangan bulat nonnegatif.')
  }
  if (input.reservedQuantity + input.consumedQuantity > input.quantity) {
    throw new Error('Jumlah kredit terpakai tidak boleh melebihi kredit yang diberikan.')
  }
  return input.quantity - input.reservedQuantity - input.consumedQuantity
}

export function creditQuantityFromPaidAmount(amount: number, unitPrice: number) {
  if (!Number.isSafeInteger(amount) || amount < 1 || !Number.isSafeInteger(unitPrice) || unitPrice < 1) {
    throw new Error('Nominal pembayaran atau harga kredit tidak valid.')
  }
  if (amount % unitPrice !== 0) {
    throw new Error('Nominal pembayaran tidak dapat dikonversi menjadi kredit.')
  }
  return amount / unitPrice
}

export function resolveNextSubscriptionPeriod(input: {
  now: Date
  latestValidUntil?: Date | null
  durationDays: number
}) {
  if (!Number.isSafeInteger(input.durationDays) || input.durationDays < 1) {
    throw new Error('Durasi paket harus berupa jumlah hari yang valid.')
  }
  const validFrom = input.latestValidUntil && input.latestValidUntil > input.now
    ? input.latestValidUntil
    : input.now
  const validUntil = new Date(validFrom.getTime() + input.durationDays * 24 * 60 * 60 * 1000)
  return { validFrom, validUntil, status: validFrom > input.now ? 'scheduled' as const : 'active' as const }
}
