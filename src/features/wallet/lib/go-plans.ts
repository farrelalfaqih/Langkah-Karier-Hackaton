export type GoPlanCode = 'LANGKAH_GO_7D' | 'LANGKAH_GO' | 'LANGKAH_GO_90D'

export const GO_PLAN_CODES = ['LANGKAH_GO_7D', 'LANGKAH_GO', 'LANGKAH_GO_90D'] as const satisfies readonly GoPlanCode[]

export type GoPlanPromo = {
  price: number
  startsAt: string
  endsAt: string
  label?: string
}

export type GoPlan = {
  code: GoPlanCode
  name: string
  days: number
  normalPrice: number
  bonusCredits: number
  maxGenerations: number
  periodAttemptLimit: number
  badge: 'popular' | 'best_value' | null
  promo: GoPlanPromo | null
}

export const GO_PLANS: readonly GoPlan[] = [
  {
    code: 'LANGKAH_GO_7D',
    name: 'Langkah Go · 7 Hari',
    days: 7,
    normalPrice: 29_000,
    bonusCredits: 2,
    maxGenerations: 50,
    periodAttemptLimit: 120,
    badge: null,
    promo: {
      price: 19_000,
      startsAt: '2026-01-01T00:00:00.000Z',
      endsAt: '2027-12-31T23:59:59.000Z',
      label: 'Promo Terbatas',
    },
  },
  {
    code: 'LANGKAH_GO',
    name: 'Langkah Go · 30 Hari',
    days: 30,
    normalPrice: 69_000,
    bonusCredits: 5,
    maxGenerations: 200,
    periodAttemptLimit: 500,
    badge: 'popular',
    promo: {
      price: 39_000,
      startsAt: '2026-01-01T00:00:00.000Z',
      endsAt: '2027-12-31T23:59:59.000Z',
      label: 'Promo Spesial',
    },
  },
  {
    code: 'LANGKAH_GO_90D',
    name: 'Langkah Go · 90 Hari',
    days: 90,
    normalPrice: 179_000,
    bonusCredits: 15,
    maxGenerations: 600,
    periodAttemptLimit: 1500,
    badge: 'best_value',
    promo: {
      price: 89_000,
      startsAt: '2026-01-01T00:00:00.000Z',
      endsAt: '2027-12-31T23:59:59.000Z',
      label: 'Super Hemat 50%',
    },
  },
] as const

export const DEFAULT_GO_PLAN_CODE: GoPlanCode = 'LANGKAH_GO'

export function getGoPlan(code: string): GoPlan | null {
  return GO_PLANS.find((plan) => plan.code === code) ?? null
}

export function getGoPlanByDays(days: number): GoPlan | null {
  return GO_PLANS.find((plan) => plan.days === days) ?? null
}

export function getDefaultGoPlan(): GoPlan {
  const plan = getGoPlan(DEFAULT_GO_PLAN_CODE)
  if (!plan) {
    throw new Error(`Paket default ${DEFAULT_GO_PLAN_CODE} tidak ditemukan di GO_PLANS.`)
  }
  return plan
}

export function resolveGoPlanPrice(plan: GoPlan, now: Date = new Date()): {
  price: number
  normalPrice: number
  promoActive: boolean
  promoLabel: string | null
  promoEndsAt: Date | null
} {
  const normalPrice = plan.normalPrice
  if (!plan.promo) {
    return {
      price: normalPrice,
      normalPrice,
      promoActive: false,
      promoLabel: null,
      promoEndsAt: null,
    }
  }

  const startsAt = new Date(plan.promo.startsAt)
  const endsAt = new Date(plan.promo.endsAt)
  const promoValid =
    Number.isSafeInteger(plan.promo.price)
    && plan.promo.price > 0
    && plan.promo.price < normalPrice
    && !Number.isNaN(startsAt.getTime())
    && !Number.isNaN(endsAt.getTime())
    && startsAt.getTime() < endsAt.getTime()

  if (!promoValid) {
    return {
      price: normalPrice,
      normalPrice,
      promoActive: false,
      promoLabel: null,
      promoEndsAt: null,
    }
  }

  const nowMs = now.getTime()
  const promoActive = nowMs >= startsAt.getTime() && nowMs < endsAt.getTime()

  if (!promoActive) {
    return {
      price: normalPrice,
      normalPrice,
      promoActive: false,
      promoLabel: null,
      promoEndsAt: null,
    }
  }

  return {
    price: plan.promo.price,
    normalPrice,
    promoActive: true,
    promoLabel: plan.promo.label?.trim() || 'Harga Promo',
    promoEndsAt: endsAt,
  }
}

export function pricePerDay(price: number, days: number): number {
  if (!Number.isSafeInteger(days) || days < 1) {
    throw new Error('Durasi paket harus berupa bilangan bulat positif.')
  }
  return Math.floor(price / days)
}

export function savingsVsMonthlyPlan(plan: GoPlan, now: Date = new Date()): number {
  const monthlyPrice = resolveGoPlanPrice(getDefaultGoPlan(), now).price
  const planPrice = resolveGoPlanPrice(plan, now).price
  const monthsEquivalent = Math.round(plan.days / 30)
  if (monthsEquivalent > 1) {
    return Math.max(0, monthlyPrice * monthsEquivalent - planPrice)
  }
  // Untuk paket 30 hari atau kurang, hitung penghematan dari harga normalnya
  return Math.max(0, plan.normalPrice - planPrice)
}
