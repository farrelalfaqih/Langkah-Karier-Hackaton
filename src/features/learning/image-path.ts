import { unlink } from 'fs/promises'
import path from 'path'

function resolveLearningImageRoot(): string {
  const explicit = process.env.LEARNING_IMAGE_STORAGE_ROOT?.trim()
  if (explicit) return explicit

  const baseRoot = process.env.STORAGE_ROOT?.trim()
  if (baseRoot) return path.join(baseRoot, 'learning-images')

  return process.platform === 'win32'
    ? path.join(process.cwd(), '.local-data', 'learning-images')
    : '/var/lib/langkahkarier/storage/learning-images'
}

export const learningImageRoot = path.resolve(/*turbopackIgnore: true*/ resolveLearningImageRoot())

export async function removeLearningImage(id: string, options: { strict?: boolean } = {}) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return
  try {
    await unlink(path.join(/*turbopackIgnore: true*/ learningImageRoot, id))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return
    if (options.strict) throw error
  }
}
