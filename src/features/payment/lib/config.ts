export function formatRupiah(value: number | null): string {
  if (!value) return 'Harga ditentukan pengelola'
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value)
}

export function shouldRetainCvAfterAnalysis(): boolean {
  const value = process.env.RETAIN_CV_AFTER_ANALYSIS?.trim().toLowerCase()
  return value !== 'false'
}
