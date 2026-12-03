import type { TryoutExamInput } from './schema'

export type TryoutTopicOption = { slug: string; name: string }

/**
 * Mengganti kategori pada seluruh section. Sectionless tidak boleh
 * menyelaraskan topik soal karena satu section dapat memuat TWK/TIU/TKP.
 */
export function applyTryoutCategoryToSections(
  content: TryoutExamInput['content'],
  topics: readonly TryoutTopicOption[],
  alignQuestions: (section: TryoutExamInput['content'][number], topicSlug: string) => void,
) {
  const firstTopic = topics[0]?.slug ?? 'logika-penalaran'
  content.forEach((section, sectionIndex) => {
    const selectedTopic = topics[sectionIndex] ?? topics[0]
    const topicSlug = selectedTopic?.slug ?? firstTopic
    section.topicSlug = topicSlug
    section.title = selectedTopic?.name ?? 'Section'
    if (!section.sectionless) alignQuestions(section, topicSlug)
  })
}
