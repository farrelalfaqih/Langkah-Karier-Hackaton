export type SimulationPhase = 'practice' | 'upcoming' | 'open' | 'closed'

export type SimulationScheduleSource = {
  mode: string
  simulationOpensAt: Date | string | null
  simulationClosesAt: Date | string | null
}

function toValidDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function getSimulationPhase(
  exam: SimulationScheduleSource,
  now: Date = new Date(),
): SimulationPhase {
  if (exam.mode !== 'simulation') {
    return 'practice'
  }
  const opensAt = toValidDate(exam.simulationOpensAt)
  const closesAt = toValidDate(exam.simulationClosesAt)
  if (!opensAt || !closesAt) {
    return 'closed'
  }
  if (now < opensAt) {
    return 'upcoming'
  }
  if (now < closesAt) {
    return 'open'
  }
  return 'closed'
}

export function isAttemptReviewLocked(
  exam: SimulationScheduleSource,
  attempt: { isRanked?: boolean | null },
  now: Date = new Date(),
): boolean {
  if (!attempt.isRanked) {
    return false
  }
  const phase = getSimulationPhase(exam, now)
  return phase !== 'closed' && phase !== 'practice'
}

export function isSimulationFinalized(
  exam: SimulationScheduleSource & { durationMinutes: number },
  now: Date = new Date(),
): boolean {
  if (exam.mode !== 'simulation') {
    return false
  }
  const closesAt = toValidDate(exam.simulationClosesAt)
  if (!closesAt) {
    return false
  }
  const finalAtMs = closesAt.getTime() + Math.max(0, exam.durationMinutes) * 60_000
  return now.getTime() >= finalAtMs
}

export function getSimulationFinalAt(
  exam: SimulationScheduleSource & { durationMinutes: number },
): Date | null {
  if (exam.mode !== 'simulation') {
    return null
  }
  const closesAt = toValidDate(exam.simulationClosesAt)
  if (!closesAt) {
    return null
  }
  return new Date(closesAt.getTime() + Math.max(0, exam.durationMinutes) * 60_000)
}

export function formatWibDateTime(value: Date | string): string {
  const date = toValidDate(value)
  if (!date) return ''
  return `${new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(date)} WIB`
}

const WIB_OFFSET_MS = 7 * 60 * 60_000

export function toWibDateTimeLocal(value: string | Date | null | undefined): string {
  const date = toValidDate(value)
  if (!date) return ''
  return new Date(date.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 16)
}

export function fromWibDateTimeLocal(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const normalized = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)
    ? `${trimmed}:00+07:00`
    : /([zZ]|[+-]\d{2}:\d{2})$/.test(trimmed)
      ? trimmed
      : `${trimmed}+07:00`
  const date = new Date(normalized)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}
