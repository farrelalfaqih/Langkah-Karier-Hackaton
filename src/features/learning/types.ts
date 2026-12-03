export type LearningBlock =
  | { id: string; type: 'paragraph'; text: string }
  | { id: string; type: 'heading'; text: string }
  | { id: string; type: 'callout'; text: string }
  | { id: string; type: 'image'; imageId: string; caption: string; alt: string }
  | { id: string; type: 'youtube'; videoId: string; caption: string }

export type LearningQuestion = {
  id: string
  prompt: string
  options: string[]
  correctIndex: number
  explanation: string
}

export type LearningLessonLength = 'singkat' | 'sedang' | 'panjang'

export type LearningReviewStatus = 'empty' | 'ai_draft' | 'manual_draft' | 'reviewed' | 'needs_review'

export type LearningLessonBrief = {
  objective: string
  keyPoints: string[]
  references?: string
  length?: LearningLessonLength
}

export type LearningQuiz = {
  id: string
  title: string
  passingPercent: number
  status?: LearningReviewStatus
  questions: LearningQuestion[]
}

export type LearningLesson = {
  id: string
  title: string
  brief?: LearningLessonBrief
  status?: LearningReviewStatus
  blocks: LearningBlock[]
}

export type LearningModule = {
  id: string
  title: string
  description: string
  quizEnabled?: boolean
  quizQuestionCount?: number
  lessons: LearningLesson[]
  quiz: LearningQuiz | null
}

export type LearningCourseMetadata = {
  slug: string
  title: string
  summary: string
  categoryId: string | null
  targetAudience?: string
  level?: 'pemula' | 'menengah'
  styleNotes?: string
}

export type LearningCourseGenerationModuleStatus = 'pending' | 'done' | 'failed'

export type LearningCourseGenerationLessonAudit = {
  model: string
  generatedAt: string
}

export type LearningCourseGenerationMeta = {
  source: 'ai' | 'manual'
  outlineModel: string
  contentModel: string
  createdAt: string
  modules: Record<string, LearningCourseGenerationModuleStatus>
  lessons?: Record<string, LearningCourseGenerationLessonAudit>
}

export type LearningContent = {
  modules: LearningModule[]
  metadata?: LearningCourseMetadata
  generation?: LearningCourseGenerationMeta
}

export type PublicLearningLesson = Omit<LearningLesson, 'brief' | 'status'>

export type PublicLearningContent = {
  modules: Array<Omit<LearningModule, 'quiz' | 'lessons' | 'quizEnabled' | 'quizQuestionCount'> & {
    lessons: PublicLearningLesson[]
    quiz: (Omit<LearningQuiz, 'questions' | 'status'> & { questions: Array<Omit<LearningQuestion, 'correctIndex' | 'explanation'>> }) | null
  }>
}
