function shuffleList<T>(list: readonly T[], attemptId: string, seedKey: string): T[] {
  let seed = 2166136261
  for (const char of `${attemptId}:${seedKey}`) {
    seed ^= char.charCodeAt(0)
    seed = Math.imul(seed, 16777619)
  }
  const ordered = [...list]
  for (let index = ordered.length - 1; index > 0; index--) {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    const target = (seed >>> 0) % (index + 1)
    ;[ordered[index], ordered[target]] = [ordered[target]!, ordered[index]!]
  }
  return ordered
}

const SKD_TOPIC_PRIORITY: Record<string, number> = {
  twk: 0,
  tiu: 1,
  tkp: 2,
}

/**
 * Mengurutkan/mengacak soal tryout secara deterministik berdasarkan attemptId.
 * Jika soal memiliki topicSlug (misal SKD), pengacakan dilakukan di DALAM setiap topik
 * sehingga urutan materi (TWK -> TIU -> TKP) tetap terjaga rapi sesuai kisi-kisi CAT BKN.
 */
export function orderTryoutQuestions<T>(questions: readonly T[], attemptId: string, sectionId: string): T[] {
  const hasTopics = questions.some(
    (q) => typeof q === 'object' && q !== null && 'topicSlug' in q && typeof (q as Record<string, unknown>).topicSlug === 'string',
  )
  if (!hasTopics) {
    return shuffleList(questions, attemptId, sectionId)
  }

  // Kelompokkan berdasarkan topicSlug, prioritaskan urutan baku SKD (TWK -> TIU -> TKP)
  const topicGroups = new Map<string, T[]>()
  for (const question of questions) {
    const topic =
      (typeof question === 'object' && question !== null && 'topicSlug' in question && typeof (question as Record<string, unknown>).topicSlug === 'string'
        ? ((question as Record<string, unknown>).topicSlug as string)
        : '__default__')
    let group = topicGroups.get(topic)
    if (!group) {
      group = []
      topicGroups.set(topic, group)
    }
    group.push(question)
  }

  const orderedTopics = Array.from(topicGroups.entries())
    .map(([topic, group], index) => ({
      topic,
      group,
      rank: SKD_TOPIC_PRIORITY[topic] ?? (100 + index),
    }))
    .sort((a, b) => a.rank - b.rank)

  const result: T[] = []
  for (const { topic, group } of orderedTopics) {
    result.push(...shuffleList(group, attemptId, `${sectionId}:${topic}`))
  }
  return result
}
