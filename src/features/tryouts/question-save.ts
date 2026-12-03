import type { TryoutExamInput, TryoutQuestionSaveInput } from './schema'

export function mergeSavedTryoutQuestion(
  content: TryoutExamInput['content'],
  input: TryoutQuestionSaveInput,
): TryoutExamInput['content'] {
  const next = structuredClone(content)
  for (const section of next) {
    section.questions = section.questions.filter((question) => question.id !== input.question.id)
  }
  const existingSection = next.find((section) => section.id === input.section.id)
  if (existingSection) {
    Object.assign(existingSection, input.section)
    existingSection.questions.splice(Math.min(input.questionIndex, existingSection.questions.length), 0, input.question)
  } else {
    next.splice(Math.min(input.sectionIndex, next.length), 0, { ...input.section, questions: [input.question] })
  }
  return next.filter((section) => section.questions.length > 0).map((section, index, sections) => ({
    ...section,
    breakDurationMinutes: index === sections.length - 1 ? 0 : section.breakDurationMinutes,
  }))
}
