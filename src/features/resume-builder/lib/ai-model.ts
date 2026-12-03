import { resolveTaskModel } from '@/lib/ai'

/** Model khusus CV Builder; analisis CV tetap memakai konfigurasi modelnya sendiri. */
export function getResumeBuilderAiModel(): string | undefined {
  return resolveTaskModel('resume_builder')
}
