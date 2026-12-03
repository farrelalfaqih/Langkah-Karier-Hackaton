/** Calendar date in the product's WIB timezone, independent of server timezone. */
export function assessmentDateWib(now = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now)
}

export function resolveAssessmentDate(value?: string): string {
  const date = value ?? assessmentDateWib()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)
    || Number.isNaN(Date.parse(`${date}T00:00:00Z`))
    || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date) {
    throw new Error('Tanggal penilaian harus tanggal valid dengan format YYYY-MM-DD.')
  }
  return date
}
