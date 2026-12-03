export const ENABLED_FEATURES = {
  analysis: true,
  resumeBuilder: true,
  jobs: true,
  jobApplications: true,
  wallet: true,
  todos: true,
  tryouts: false,
  learning: false,
  training: false,
  blog: false,
  admin: false,
} as const

export type FeatureKey = keyof typeof ENABLED_FEATURES

export function isFeatureEnabled(feature: FeatureKey): boolean {
  return ENABLED_FEATURES[feature]
}
