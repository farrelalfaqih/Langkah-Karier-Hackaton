import 'server-only'

import { and, eq } from 'drizzle-orm'

import { db } from '@/db'
import { learningEnrollments, learningLessonProgress, learningQuizAttempts } from '@/db/schema/learning'
import type { LearningContent } from './types'

export async function getLearningProgress(enrollmentId: string, content: LearningContent) {
  const [lessons, attempts] = await Promise.all([
    db.select({ lessonId: learningLessonProgress.lessonId }).from(learningLessonProgress).where(eq(learningLessonProgress.enrollmentId, enrollmentId)),
    db.select({ quizId: learningQuizAttempts.quizId }).from(learningQuizAttempts).where(and(eq(learningQuizAttempts.enrollmentId, enrollmentId), eq(learningQuizAttempts.passed, true))),
  ])
  const completedLessonIds = [...new Set(lessons.map((row) => row.lessonId))]
  const passedQuizIds = [...new Set(attempts.map((row) => row.quizId))]
  const lessonIds = content.modules.flatMap((module) => module.lessons.map((lesson) => lesson.id))
  const quizIds = content.modules.flatMap((module) => module.quiz ? [module.quiz.id] : [])
  const total = lessonIds.length + quizIds.length
  const done = lessonIds.filter((id) => completedLessonIds.includes(id)).length + quizIds.filter((id) => passedQuizIds.includes(id)).length
  return { completedLessonIds, passedQuizIds, total, done, finished: total > 0 && done === total }
}

export async function syncLearningCompletion(enrollmentId: string, content: LearningContent) {
  const progress = await getLearningProgress(enrollmentId, content)
  if (progress.finished) await db.update(learningEnrollments).set({ status: 'completed', completedAt: new Date() }).where(and(eq(learningEnrollments.id, enrollmentId), eq(learningEnrollments.status, 'active')))
  return progress
}
