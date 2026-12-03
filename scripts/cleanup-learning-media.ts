import { and, eq, lt } from 'drizzle-orm'

import { db, sql } from '@/db'
import { learningCourseVersions, learningMedia } from '@/db/schema/learning'
import { removeLearningImage } from '@/features/learning/image-path'
import { referencedLearningImageIds } from '@/features/learning/validation'

async function main() {
  const args = process.argv.slice(2)
  if (args.length !== 1 || !['--dry-run', '--apply'].includes(args[0])) {
    console.error('Gunakan --dry-run atau --apply.')
    process.exitCode = 2
    return
  }

  // Gambar yang baru diunggah dapat berada di editor dan belum tersimpan dalam versi kelas.
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  const [versions, oldMedia] = await Promise.all([
    db.select({ content: learningCourseVersions.content }).from(learningCourseVersions),
    db.select({ id: learningMedia.id, createdAt: learningMedia.createdAt }).from(learningMedia).where(lt(learningMedia.createdAt, cutoff)),
  ])
  const referenced = referencedLearningImageIds(versions.map((row) => row.content))
  const orphanIds = oldMedia.filter((row) => !referenced.has(row.id)).map((row) => row.id)
  if (args[0] === '--dry-run') {
    console.info(JSON.stringify({ mode: 'dry-run', cutoff: cutoff.toISOString(), orphanCount: orphanIds.length }))
    return
  }

  let deleted = 0
  for (const id of orphanIds.slice(0, 100)) {
    // Periksa ulang: admin mungkin menyimpan draf ketika skrip berjalan.
    const currentVersions = await db.select({ content: learningCourseVersions.content }).from(learningCourseVersions)
    if (referencedLearningImageIds(currentVersions.map((row) => row.content)).has(id)) continue
    await removeLearningImage(id, { strict: true })
    const rows = await db.delete(learningMedia).where(and(eq(learningMedia.id, id), lt(learningMedia.createdAt, cutoff))).returning({ id: learningMedia.id })
    if (!rows.length) continue
    deleted += 1
  }
  console.info(JSON.stringify({ mode: 'apply', cutoff: cutoff.toISOString(), candidates: orphanIds.length, deleted, batchLimit: 100 }))
}

main().catch((error) => {
  console.error('LEARNING_MEDIA_CLEANUP_FAILED', error instanceof Error ? error.message : error)
  process.exitCode = 1
}).finally(async () => {
  await sql.end()
})
