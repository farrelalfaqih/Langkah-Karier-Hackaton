export type SkdSubtopic = {
  slug: string
  name: string
  topicSlug: 'twk' | 'tiu' | 'tkp'
  groupSlug?: 'verbal' | 'numerik' | 'figural' | null
  groupName?: 'Verbal' | 'Numerik' | 'Figural' | null
  sortOrder: number
}

/**
 * Taksonomi 21 sub-materi dalam 14 kelompok resmi kisi-kisi SKD CPNS (Keputusan MenPAN-RB).
 * Urutan dan penamaan mengikuti standar resmi CAT BKN:
 * - TWK (5): Nasionalisme, Integritas, Bela Negara, Pilar Negara, Bahasa Negara
 * - TIU (3 kelompok / 10 sub-jenis): Kemampuan Verbal, Kemampuan Numerik, Kemampuan Figural
 * - TKP (6): Pelayanan Publik, Jejaring Kerja, Sosial Budaya, TIK, Profesionalisme, Anti-Radikalisme
 */
export const SKD_SUBTOPICS: readonly SkdSubtopic[] = [
  // TWK (5 sub-materi)
  { slug: 'twk-nasionalisme', name: 'Nasionalisme', topicSlug: 'twk', sortOrder: 1 },
  { slug: 'twk-integritas', name: 'Integritas', topicSlug: 'twk', sortOrder: 2 },
  { slug: 'twk-bela-negara', name: 'Bela Negara', topicSlug: 'twk', sortOrder: 3 },
  { slug: 'twk-pilar-negara', name: 'Pilar Negara', topicSlug: 'twk', sortOrder: 4 },
  { slug: 'twk-bahasa-indonesia', name: 'Bahasa Negara', topicSlug: 'twk', sortOrder: 5 },

  // TIU - Kemampuan Verbal (3 sub-materi)
  { slug: 'tiu-verbal-analogi', name: 'Analogi', topicSlug: 'tiu', groupSlug: 'verbal', groupName: 'Verbal', sortOrder: 6 },
  { slug: 'tiu-verbal-silogisme', name: 'Silogisme', topicSlug: 'tiu', groupSlug: 'verbal', groupName: 'Verbal', sortOrder: 7 },
  { slug: 'tiu-verbal-analitis', name: 'Analitis', topicSlug: 'tiu', groupSlug: 'verbal', groupName: 'Verbal', sortOrder: 8 },

  // TIU - Kemampuan Numerik (4 sub-materi)
  { slug: 'tiu-numerik-berhitung', name: 'Berhitung', topicSlug: 'tiu', groupSlug: 'numerik', groupName: 'Numerik', sortOrder: 9 },
  { slug: 'tiu-numerik-deret-angka', name: 'Deret Angka', topicSlug: 'tiu', groupSlug: 'numerik', groupName: 'Numerik', sortOrder: 10 },
  { slug: 'tiu-numerik-perbandingan-kuantitatif', name: 'Perbandingan Kuantitatif', topicSlug: 'tiu', groupSlug: 'numerik', groupName: 'Numerik', sortOrder: 11 },
  { slug: 'tiu-numerik-soal-cerita', name: 'Soal Cerita', topicSlug: 'tiu', groupSlug: 'numerik', groupName: 'Numerik', sortOrder: 12 },

  // TIU - Kemampuan Figural (3 sub-materi)
  { slug: 'tiu-figural-analogi', name: 'Analogi', topicSlug: 'tiu', groupSlug: 'figural', groupName: 'Figural', sortOrder: 13 },
  { slug: 'tiu-figural-ketidaksamaan', name: 'Ketidaksamaan', topicSlug: 'tiu', groupSlug: 'figural', groupName: 'Figural', sortOrder: 14 },
  { slug: 'tiu-figural-serial', name: 'Serial', topicSlug: 'tiu', groupSlug: 'figural', groupName: 'Figural', sortOrder: 15 },

  // TKP (6 sub-materi)
  { slug: 'tkp-pelayanan-publik', name: 'Pelayanan Publik', topicSlug: 'tkp', sortOrder: 16 },
  { slug: 'tkp-jejaring-kerja', name: 'Jejaring Kerja', topicSlug: 'tkp', sortOrder: 17 },
  { slug: 'tkp-sosial-budaya', name: 'Sosial Budaya', topicSlug: 'tkp', sortOrder: 18 },
  { slug: 'tkp-tik', name: 'Teknologi Informasi dan Komunikasi (TIK)', topicSlug: 'tkp', sortOrder: 19 },
  { slug: 'tkp-profesionalisme', name: 'Profesionalisme', topicSlug: 'tkp', sortOrder: 20 },
  { slug: 'tkp-anti-radikalisme', name: 'Anti-Radikalisme', topicSlug: 'tkp', sortOrder: 21 },
] as const

const SUBTOPIC_BY_SLUG = new Map<string, SkdSubtopic>(
  SKD_SUBTOPICS.map((sub) => [sub.slug, sub]),
)

const SUBTOPIC_SLUG_ALIASES: Record<string, string> = {
  'twk-bahasa-negara': 'twk-bahasa-indonesia',
}

export function findSubtopic(slug: string | null | undefined): SkdSubtopic | undefined {
  if (!slug) return undefined
  const canonical = SUBTOPIC_SLUG_ALIASES[slug] ?? slug
  return SUBTOPIC_BY_SLUG.get(canonical)
}

export function getSubtopicsByTopic(topicSlug: string): SkdSubtopic[] {
  return SKD_SUBTOPICS.filter((sub) => sub.topicSlug === topicSlug)
}

export function isValidSubtopicForTopic(subtopicSlug: string | null | undefined, topicSlug: string): boolean {
  if (!subtopicSlug) return true
  const item = findSubtopic(subtopicSlug)
  if (!item) return false
  return item.topicSlug === topicSlug
}

export type SubtopicResolutionResult =
  | { success: true; subtopic: SkdSubtopic }
  | { success: false; reason: 'not_found' | 'ambiguous' | 'topic_mismatch'; candidates?: string[] }

/**
 * Mencocokkan input sub-materi (bisa berupa slug, nama, atau format kelompok-nama)
 * ke taksonomi resmi. Menolak nama ambigu seperti "Analogi" tanpa penjelas kelompok.
 */
export function resolveSubtopicInput(raw: string | null | undefined, expectedTopicSlug?: string): SubtopicResolutionResult {
  if (!raw || !raw.trim()) return { success: false, reason: 'not_found' }
  const clean = raw.trim().toLowerCase()

  // 1. Pencocokan langsung slug (termasuk alias resmi baru seperti twk-bahasa-negara)
  const canonicalSlug = SUBTOPIC_SLUG_ALIASES[clean] ?? clean
  const exactSlug = SUBTOPIC_BY_SLUG.get(canonicalSlug)
  if (exactSlug) {
    if (expectedTopicSlug && exactSlug.topicSlug !== expectedTopicSlug.toLowerCase()) {
      return { success: false, reason: 'topic_mismatch' }
    }
    return { success: true, subtopic: exactSlug }
  }

  // Alias khusus: TIK & nama lama "Bahasa Indonesia" -> "Bahasa Negara"
  if (clean === 'tik' || clean === 'tkp-tik') {
    const tik = SUBTOPIC_BY_SLUG.get('tkp-tik')!
    if (expectedTopicSlug && tik.topicSlug !== expectedTopicSlug.toLowerCase()) {
      return { success: false, reason: 'topic_mismatch' }
    }
    return { success: true, subtopic: tik }
  }

  if (clean === 'bahasa indonesia') {
    const bahasaNegara = SUBTOPIC_BY_SLUG.get('twk-bahasa-indonesia')!
    if (expectedTopicSlug && bahasaNegara.topicSlug !== expectedTopicSlug.toLowerCase()) {
      return { success: false, reason: 'topic_mismatch' }
    }
    return { success: true, subtopic: bahasaNegara }
  }

  // 2. Pencocokan format gabungan kelompok-nama (misal "Verbal - Analogi", "Kemampuan Numerik - Deret Angka", "Figural: Analogi")
  const normalizedCompound = clean.replace(/[-_:/]+/g, ' ').replace(/\s+/g, ' ').trim()
  for (const sub of SKD_SUBTOPICS) {
    if (sub.groupName) {
      const c1 = `${sub.groupSlug} ${sub.name}`.toLowerCase()
      const c2 = `${sub.groupName} ${sub.name}`.toLowerCase()
      const c3 = `kemampuan ${sub.groupName} ${sub.name}`.toLowerCase()
      if (normalizedCompound === c1 || normalizedCompound === c2 || normalizedCompound === c3) {
        if (expectedTopicSlug && sub.topicSlug !== expectedTopicSlug.toLowerCase()) {
          return { success: false, reason: 'topic_mismatch' }
        }
        return { success: true, subtopic: sub }
      }
    }
  }

  // 3. Pencocokan nama
  const pool = expectedTopicSlug
    ? SKD_SUBTOPICS.filter((s) => s.topicSlug === expectedTopicSlug.toLowerCase())
    : SKD_SUBTOPICS

  const matchesByName = pool.filter(
    (s) => s.name.toLowerCase() === clean || s.name.toLowerCase().replace(/[-_:/]+/g, ' ') === normalizedCompound,
  )

  if (matchesByName.length === 1) {
    return { success: true, subtopic: matchesByName[0]! }
  }

  if (matchesByName.length > 1) {
    return {
      success: false,
      reason: 'ambiguous',
      candidates: matchesByName.map((m) => `${m.groupName ? `${m.groupName} – ` : ''}${m.name} (${m.slug})`),
    }
  }

  return { success: false, reason: 'not_found' }
}
