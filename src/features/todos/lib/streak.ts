import { diffWibDays, shiftWibDay, wibMonthStartKey, wibWeekDays } from '@/lib/wib-date'

export type StreakState = 'starter' | 'safe' | 'at_risk' | 'grace_used'

export type WeekDayBarStatus = 'active' | 'grace' | 'today_pending' | 'missed' | 'future'

export interface StreakWeekDay {
  day: string
  label: string
  status: WeekDayBarStatus
}

export interface StreakSummary {
  days: number
  state: StreakState
  todayActive: boolean
  graceUsedRecently: boolean
  message: string
  weekDays: StreakWeekDay[]
  activeDaysLast7: number
  activeDaysThisMonth: number
}

/**
 * Menghitung streak harian WIB dengan 1 hari jeda mingguan bergulir (cooldown 7 hari kalender).
 *
 * Aturan inti:
 * - Hanya hari dengan aktivitas nyata (`user_activity_days`) yang menambah hitungan `days`.
 * - Melewatkan 1 hari (selisih = 2 hari antar aktivitas) diperbolehkan selama selisih ke hari jeda
 *   terakhir >= 7 hari (maksimal 1 jeda per 7 hari berturut-turut). Hari jeda TIDAK menambah +1.
 * - Melewatkan >= 2 hari berturut-turut atau melewatkan 1 hari lagi dalam < 7 hari memutus streak.
 */
export function calculateWibStreak(activeDayKeys: string[], todayKey: string): StreakSummary {
  const uniqueSorted = Array.from(
    new Set(activeDayKeys.filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day) && day <= todayKey)),
  ).sort()

  const activeSet = new Set(uniqueSorted)
  const monthStart = wibMonthStartKey(todayKey)

  let activeDaysLast7 = 0
  for (let offset = 0; offset < 7; offset += 1) {
    if (activeSet.has(shiftWibDay(todayKey, -offset))) {
      activeDaysLast7 += 1
    }
  }

  let activeDaysThisMonth = 0
  for (const day of uniqueSorted) {
    if (day >= monthStart) activeDaysThisMonth += 1
  }

  let streakCount = 0
  let lastMissedDay: string | null = null
  let graceDays: string[] = []

  for (let idx = 0; idx < uniqueSorted.length; idx += 1) {
    const curr = uniqueSorted[idx]!
    if (idx === 0) {
      streakCount = 1
      lastMissedDay = null
      graceDays = []
      continue
    }

    const prev = uniqueSorted[idx - 1]!
    const gap = diffWibDays(curr, prev)

    if (gap === 1) {
      streakCount += 1
    } else if (gap === 2) {
      const missedDay = shiftWibDay(prev, 1)
      const canUseGrace = lastMissedDay === null || diffWibDays(missedDay, lastMissedDay) >= 7
      if (canUseGrace) {
        streakCount += 1
        lastMissedDay = missedDay
        graceDays.push(missedDay)
      } else {
        // Dua hari bolos dalam rentang < 7 hari: streak putus sebelum `curr`.
        streakCount = 1
        lastMissedDay = null
        graceDays = []
      }
    } else {
      // Bolos >= 2 hari berturut-turut.
      streakCount = 1
      lastMissedDay = null
      graceDays = []
    }
  }

  let days = 0
  let todayActive = false
  let state: StreakState = 'starter'

  if (uniqueSorted.length > 0) {
    const lastDay = uniqueSorted[uniqueSorted.length - 1]!
    const tailGap = diffWibDays(todayKey, lastDay)

    if (tailGap === 0) {
      todayActive = true
      days = streakCount
      state = 'safe'
    } else if (tailGap === 1) {
      todayActive = false
      days = streakCount
      state = 'at_risk'
    } else if (tailGap === 2) {
      const yesterday = shiftWibDay(todayKey, -1)
      const canUseGrace = lastMissedDay === null || diffWibDays(yesterday, lastMissedDay) >= 7
      if (canUseGrace) {
        todayActive = false
        days = streakCount
        state = 'grace_used'
        graceDays.push(yesterday)
        lastMissedDay = yesterday
      } else {
        todayActive = false
        days = 0
        state = 'starter'
        graceDays = []
        lastMissedDay = null
      }
    } else {
      todayActive = false
      days = 0
      state = 'starter'
      graceDays = []
      lastMissedDay = null
    }
  }

  const graceSet = new Set(graceDays)
  const graceUsedRecently =
    lastMissedDay !== null && diffWibDays(todayKey, lastMissedDay) < 7

  const weekDays: StreakWeekDay[] = wibWeekDays(todayKey).map(({ day, label }) => {
    let status: WeekDayBarStatus
    if (day > todayKey) {
      status = 'future'
    } else if (activeSet.has(day)) {
      status = 'active'
    } else if (graceSet.has(day)) {
      status = 'grace'
    } else if (day === todayKey) {
      status = 'today_pending'
    } else {
      status = 'missed'
    }
    return { day, label, status }
  })

  let message: string
  if (state === 'starter') {
    message = 'Mulai langkah hari ini — selesaikan 1 aktivitas nyata'
  } else if (state === 'grace_used') {
    message = `${days} hari · Jeda mingguan dipakai kemarin, yuk aktif hari ini`
  } else if (state === 'at_risk') {
    message = `${days} hari · Lakukan 1 aktivitas hari ini agar tetap terjaga`
  } else if (days === 1) {
    message = '1 hari · Terjaga hari ini, teruskan besok!'
  } else {
    message = `${days} hari · Terjaga hari ini${graceUsedRecently ? ' · Jeda minggu ini terpakai' : ''}`
  }

  return {
    days,
    state,
    todayActive,
    graceUsedRecently,
    message,
    weekDays,
    activeDaysLast7,
    activeDaysThisMonth,
  }
}
