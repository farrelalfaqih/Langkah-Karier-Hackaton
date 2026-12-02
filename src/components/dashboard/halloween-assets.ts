/**
 * Ilustrasi versi Halloween. Registry ini memisahkan path aset dari komponen,
 * sehingga ilustrasi bisa diganti tanpa mengubah struktur dashboard.
 */
export const HALLOWEEN_ASSETS = {
  welcome: '/images/illustrations/halloween/dashboard-welcome.webp',
  cvPromo: '/images/illustrations/halloween/dashboard-cv-promo.webp',
  analysis: '/images/illustrations/halloween/career-analysis.webp',
  builder: '/images/illustrations/halloween/career-builder.webp',
  learning: '/images/illustrations/halloween/career-learning.webp',
  tryout: '/images/illustrations/halloween/tryout-hero.webp',
  applications: '/images/illustrations/halloween/career-applications.webp',
  history: '/images/illustrations/halloween/career-history.webp',
  credits: '/images/illustrations/halloween/career-credits.webp',
} as const

const HALLOWEEN_ILLUSTRATION_BY_LIGHT_SRC: Record<string, string> = {
  '/images/illustrations/dashboard-welcome-soft.webp': HALLOWEEN_ASSETS.welcome,
  '/images/illustrations/dashboard-cv-promo-soft.webp': HALLOWEEN_ASSETS.analysis,
  '/images/illustrations/career-analysis-soft.webp': HALLOWEEN_ASSETS.analysis,
  '/images/illustrations/career-builder-soft.webp': HALLOWEEN_ASSETS.builder,
  '/images/illustrations/career-learning-soft.webp': HALLOWEEN_ASSETS.learning,
  '/images/illustrations/tryout-hero-soft.png': HALLOWEEN_ASSETS.tryout,
  '/images/illustrations/career-applications-soft.webp': HALLOWEEN_ASSETS.applications,
  '/images/illustrations/career-credits-soft.webp': HALLOWEEN_ASSETS.credits,
}

export function getHalloweenIllustration(lightSrc: string): string | undefined {
  return HALLOWEEN_ILLUSTRATION_BY_LIGHT_SRC[lightSrc]
}
