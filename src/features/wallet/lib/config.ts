import { GO_PLANS, resolveGoPlanPrice } from './go-plans'

function positiveMoney(value: string | undefined, fallback: number) {
  const parsed = Number(value ?? fallback)
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback
}

export function getResumeAiPassDailyLimit() {
  return positiveMoney(process.env.CV_BUILDER_AI_PASS_DAILY_LIMIT, 60)
}

export function getResumeAiLimitedDailyLimit() {
  return positiveMoney(process.env.CV_BUILDER_AI_LIMITED_DAILY_LIMIT, 5)
}

export function getResumeAiCooldownSeconds() {
  return positiveMoney(process.env.CV_BUILDER_AI_COOLDOWN_SECONDS, 5)
}

export function getResumeAiHourlyAttemptLimit() {
  return positiveMoney(process.env.CV_BUILDER_AI_HOURLY_ATTEMPT_LIMIT, 20)
}

export function getAnalysisCreditsPerReport() {
  return positiveMoney(process.env.ANALYSIS_CREDITS_PER_REPORT, 1)
}

export function getShareCampaignRewardCredits() {
  return positiveMoney(process.env.SHARE_CAMPAIGN_REWARD_CREDITS, 2)
}

export function getShareCampaignCooldownHours() {
  const parsed = Number(process.env.SHARE_CAMPAIGN_COOLDOWN_HOURS ?? 24)
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : 24
}

export function getAnalysisCreditValidityDays() {
  return positiveMoney(process.env.ANALYSIS_CREDIT_VALIDITY_DAYS, 365)
}

export function getAnalysisCreditUnitPrice() {
  return positiveMoney(process.env.ANALYSIS_CREDIT_UNIT_PRICE_RUPIAH, 1000)
}

export const MIN_CUSTOM_ANALYSIS_CREDITS = 5
export const MAX_CUSTOM_ANALYSIS_CREDITS = 1000
export const CUSTOM_ANALYSIS_CREDIT_PRODUCT_CODE = 'ANALYSIS_CREDIT_CUSTOM'

export type MonetizationProduct = {
  code: string
  kind: 'package' | 'analysis_credit_pack'
  name: string
  description: string
  price: number
  creditQuantity: number
  packageDurationDays: number | null
}

export function getCustomAnalysisCreditProduct(quantity: number): MonetizationProduct {
  if (
    !Number.isSafeInteger(quantity)
    || quantity < MIN_CUSTOM_ANALYSIS_CREDITS
    || quantity > MAX_CUSTOM_ANALYSIS_CREDITS
  ) {
    throw new Error(`Jumlah kredit harus antara ${MIN_CUSTOM_ANALYSIS_CREDITS} dan ${MAX_CUSTOM_ANALYSIS_CREDITS}.`)
  }

  return {
    code: `${CUSTOM_ANALYSIS_CREDIT_PRODUCT_CODE}_${quantity}`,
    kind: 'analysis_credit_pack',
    name: `${quantity} Kredit`,
    description: `${quantity} Kredit dengan harga Rp1.000 per kredit.`,
    price: getAnalysisCreditUnitPrice() * quantity,
    creditQuantity: quantity,
    packageDurationDays: null,
  }
}

export function getMonetizationProducts(now: Date = new Date()): MonetizationProduct[] {
  const packageProducts: MonetizationProduct[] = GO_PLANS.map((plan) => {
    const pricing = resolveGoPlanPrice(plan, now)
    const creditNote = plan.bonusCredits > 0 ? ` Termasuk ${plan.bonusCredits} Kredit.` : ''
    return {
      code: plan.code,
      kind: 'package',
      name: plan.name,
      description: `AI Builder tanpa batas (pemakaian wajar) dan semua tryout Premium selama ${plan.days} hari.${creditNote}`,
      price: pricing.price,
      creditQuantity: plan.bonusCredits,
      packageDurationDays: plan.days,
    }
  })

  return [
    ...packageProducts,
    {
      code: 'ANALYSIS_CREDIT_5',
      kind: 'analysis_credit_pack',
      name: '5 Kredit',
      description: 'Lima Kredit dengan harga Rp1.000 per kredit.',
      price: getAnalysisCreditUnitPrice() * 5,
      creditQuantity: 5,
      packageDurationDays: null,
    },
    {
      code: 'ANALYSIS_CREDIT_10',
      kind: 'analysis_credit_pack',
      name: '10 Kredit',
      description: 'Sepuluh Kredit dengan harga Rp1.000 per kredit.',
      price: getAnalysisCreditUnitPrice() * 10,
      creditQuantity: 10,
      packageDurationDays: null,
    },
  ]
}

export function getMonetizationProduct(code: string, now: Date = new Date()) {
  return getMonetizationProducts(now).find((product) => product.code === code) ?? null
}
