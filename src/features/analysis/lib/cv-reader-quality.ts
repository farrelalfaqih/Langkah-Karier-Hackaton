import type {
  CvReaderOutput,
} from '../schemas/cv-reader.schema'

export interface SectionBasedAssessmentLike {
  sections: Array<{
    inferred?: boolean
    sourceTitle: string
    sectionTypes: string[]
    entryReviews?: Array<{
      sourceLabel: string
      organization: string | null
      dateRange: string | null
    }>
  }>
  missingRecommendedSections: Array<{
    sectionType: string
  }>
}

interface ParsedSection {
  title: string
  normalizedTitle: string
  content: string
  entries: ParsedEntry[]
}

interface ParsedEntry {
  label: string
  normalizedLabel: string
  organization: string | null
  dateRange: string | null
  content: string
}

const STRUCTURED_SECTION_PATTERN =
  /^\[(?:SECTION:\s*([^\]]+)|(PROFILE\s*-\s*INFERRED))\]\s*$/gim

const STRUCTURED_ENTRY_PATTERN =
  /^\[ENTRY LABEL:\s*([^\]]+)\]\s*$/gim

const EXPERIENCE_SECTION_TYPES = new Set([
  'experience',
  'organization',
  'projects',
  'events',
  'volunteer',
])

const SKILL_HEADING_PATTERN =
  /(?:skill|keahlian|keterampilan|kompetensi|kemampuan|tools?|expertise|proficienc|capabilit)/i

const SKILL_LABEL_PATTERN =
  /(?:^|\n)\s*(?:soft\s*skills?|hard\s*skills?|skills?|keahlian|keterampilan|kompetensi|tools?)\s*:/i

const SKILL_LABEL_VALUE_PATTERN =
  /(?:^|\n)\s*(?:soft\s*skills?|hard\s*skills?|skills?|keahlian|keterampilan|kompetensi|tools?)\s*:\s*([^\r\n]+)/gim

const MONTH_PATTERN =
  '(?:jan(?:uari|uary)?|feb(?:ruari|ruary)?|mar(?:et|ch)?|apr(?:il)?|mei|may|jun(?:i|e)?|jul(?:i|y)?|agu?s?t?|aug(?:ust)?|sep(?:t(?:ember)?)?|okt(?:ober)?|oct(?:ober)?|nov(?:ember)?|des(?:ember)?|dec(?:ember)?)'

const DATE_ONLY_PATTERN = new RegExp(
  `^(?:${MONTH_PATTERN}|now|present|sekarang|hingga|sampai|\\d{1,2}|\\d{4}|[-–—/&.,:()\\s])+$`,
  'i',
)

function normalizeTitle(
  value: string,
): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function normalizeEvidenceText(
  value: string,
): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#.]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+|\.+$/g, '')
}

function extractLabelledSkillGroups(
  rawText: string,
): string[][] {
  return [
    ...rawText.matchAll(
      SKILL_LABEL_VALUE_PATTERN,
    ),
  ]
    .map((match) =>
      (match[1] || '')
        .split(
          /[,;|•·]|\s+(?:dan|and)\s+/i,
        )
        .map(normalizeEvidenceText)
        .filter(
          (item) => item.length >= 2,
        ),
    )
    .filter((group) => group.length > 0)
}

function labelledSkillsAreMapped(
  rawText: string,
  skillSections: Array<Pick<ParsedSection, 'content'>>,
): boolean {
  if (skillSections.length === 0) {
    return false
  }

  const labelledGroups =
    extractLabelledSkillGroups(
      rawText,
    )

  if (labelledGroups.length === 0) {
    return true
  }

  const combinedSkillContent =
    normalizeEvidenceText(
      skillSections
        .map(
          (section) =>
            section.content,
        )
        .join('\n'),
    )

  return labelledGroups.every(
    (group) =>
      group.some((skill) =>
        combinedSkillContent.includes(
          skill,
        ),
      ),
  )
}

export function inspectStructuredCvReaderOutput(
  rawText: string,
  output: CvReaderOutput,
): string[] {
  const issues: string[] = []
  const skillSections = output.sections
    .filter(
      (section) =>
        section.semanticTypes.includes(
          'skills',
        ) ||
        SKILL_HEADING_PATTERN.test(
          section.originalTitle,
        ),
    )
    .map((section) => ({
      title: section.originalTitle,
      normalizedTitle:
        normalizeTitle(
          section.originalTitle,
        ),
      content: section.content,
    }))

  if (
    output.sections.some(
      (section) =>
        !hasSubstantiveContent(
          section.content,
        ),
    )
  ) {
    issues.push(
      'section_without_substantive_content',
    )
  }

  if (
    SKILL_LABEL_PATTERN.test(rawText) &&
    !labelledSkillsAreMapped(
      rawText,
      skillSections,
    )
  ) {
    issues.push(
      'labelled_skills_not_mapped_to_skill_section',
    )
  }

  return [...new Set(issues)]
}

function hasSubstantiveContent(
  content: string,
): boolean {
  const compact = content
    .replace(/^[•*\-–—]+/gm, '')
    .replace(/\s+/g, ' ')
    .trim()

  if (!compact || DATE_ONLY_PATTERN.test(compact)) {
    return false
  }

  const words = compact.match(/[\p{L}]{2,}/gu) ?? []
  return words.length >= 1
}

export function parseStructuredCvSections(
  parsedCvText: string,
): ParsedSection[] {
  const matches = [
    ...parsedCvText.matchAll(
      STRUCTURED_SECTION_PATTERN,
    ),
  ]

  return matches.map(
    (match, index) => {
      const title =
        (match[1] || match[2] || '')
          .trim()

      const contentStart =
        (match.index ?? 0) +
        match[0].length

      const contentEnd =
        matches[index + 1]?.index ??
        parsedCvText.length

      const content = parsedCvText
        .slice(
          contentStart,
          contentEnd,
        )
        .trim()

      return {
        title,
        normalizedTitle:
          normalizeTitle(title),
        content,
        entries:
          parseStructuredCvEntries(
            content,
          ),
      }
    },
  )
}

function parseStructuredCvEntries(
  sectionContent: string,
): ParsedEntry[] {
  const matches = [
    ...sectionContent.matchAll(
      STRUCTURED_ENTRY_PATTERN,
    ),
  ]

  return matches.map((match, index) => {
    const label = (match[1] || '').trim()
    const contentStart =
      (match.index ?? 0) + match[0].length
    const contentEnd =
      matches[index + 1]?.index ??
      sectionContent.length

    const content = sectionContent
      .slice(contentStart, contentEnd)
      .trim()
    const metadataValue = (
      label: 'ORGANIZATION' | 'DATE',
    ) => {
      const value = content.match(
        new RegExp(
          `^\\[ENTRY ${label}:\\s*([^\\]]+)\\]\\s*$`,
          'im',
        ),
      )?.[1]?.trim()

      return !value ||
        normalizeTitle(value) ===
          'tidak tersedia'
        ? null
        : value
    }

    return {
      label,
      normalizedLabel:
        normalizeTitle(label),
      organization:
        metadataValue('ORGANIZATION'),
      dateRange: metadataValue('DATE'),
      content,
    }
  })
}

export function inspectCvReaderOutput(
  rawText: string,
  parsedCvText: string,
): string[] {
  const issues: string[] = []
  const sections =
    parseStructuredCvSections(
      parsedCvText,
    )

  if (
    !/^\[CANDIDATE NAME\]\s*$/im.test(
      parsedCvText,
    )
  ) {
    issues.push(
      'candidate_marker_missing',
    )
  }

  if (sections.length === 0) {
    issues.push(
      'structured_sections_missing',
    )
  }

  if (
    sections.some(
      (section) =>
        !hasSubstantiveContent(
          section.content,
        ),
    )
  ) {
    issues.push(
      'section_without_substantive_content',
    )
  }

  if (SKILL_LABEL_PATTERN.test(rawText)) {
    const skillSections =
      sections.filter(
        (section) =>
          SKILL_HEADING_PATTERN.test(
            section.title,
          ),
      )

    if (!labelledSkillsAreMapped(
      rawText,
      skillSections,
    )) {
      issues.push(
        'labelled_skills_not_mapped_to_skill_section',
      )
    }
  }

  return [...new Set(issues)]
}

/**
 * Menghapus kontradiksi yang aman diperbaiki tanpa meminta AI menulis ulang.
 * Sebuah tipe yang sudah dinilai tidak mungkin sekaligus menjadi section yang
 * hilang. Normalisasi ini tidak menyentuh skor, review, maupun rekomendasi lain.
 */
export function normalizeAssessmentMissingSections<T extends SectionBasedAssessmentLike>(
  assessment: T,
): {
  data: T
  removedCount: number
} {
  const presentTypes = new Set(
    assessment.sections.flatMap(
      (section) => section.sectionTypes,
    ),
  )
  const missingRecommendedSections =
    assessment.missingRecommendedSections.filter(
      (section) =>
        !presentTypes.has(
          section.sectionType,
        ),
    )
  const removedCount =
    assessment.missingRecommendedSections.length -
    missingRecommendedSections.length

  return {
    data: removedCount > 0
      ? {
          ...assessment,
          missingRecommendedSections,
        }
      : assessment,
    removedCount,
  }
}

export function inspectAssessmentGrounding(
  parsedCvText: string,
  assessment: SectionBasedAssessmentLike,
): string[] {
  const issues: string[] = []
  const parsedSections =
    parseStructuredCvSections(
      parsedCvText,
    )
  const sectionsByTitle = new Map(
    parsedSections.map(
      (section) => [
        section.normalizedTitle,
        section,
      ],
    ),
  )

  for (const section of assessment.sections) {
    if (section.inferred) {
      continue
    }

    const source = sectionsByTitle.get(
      normalizeTitle(
        section.sourceTitle,
      ),
    )

    if (!source) {
      issues.push(
        'assessment_section_not_in_reader_output',
      )
      continue
    }

    if (
      !hasSubstantiveContent(
        source.content,
      )
    ) {
      issues.push(
        'assessment_scored_empty_section',
      )
    }

    const requiresEntryReviews =
      section.sectionTypes.some(
        (type) =>
          EXPERIENCE_SECTION_TYPES.has(type),
      ) && source.entries.length > 0
    const entryReviews =
      section.entryReviews ?? []

    if (
      requiresEntryReviews &&
      entryReviews.length !==
        source.entries.length
    ) {
      issues.push(
        'assessment_entries_not_preserved',
      )
    }

    const entriesDoNotMatch =
      entryReviews.length ===
        source.entries.length &&
      entryReviews.some(
        (review, index) => {
          const sourceEntry =
            source.entries[index]
          const normalizedNullable = (
            value: string | null,
          ) => value
            ? normalizeTitle(value)
            : null

          return !sourceEntry ||
            sourceEntry.normalizedLabel !==
              normalizeTitle(
                review.sourceLabel,
              ) ||
            normalizedNullable(
              sourceEntry.organization,
            ) !==
              normalizedNullable(
                review.organization,
              ) ||
            normalizedNullable(
              sourceEntry.dateRange,
            ) !==
              normalizedNullable(
                review.dateRange,
              )
        },
      )

    if (entriesDoNotMatch) {
      issues.push(
        'assessment_entry_not_in_reader_output',
      )
    }
  }

  const presentTypes = new Set(
    assessment.sections.flatMap(
      (section) =>
        section.sectionTypes,
    ),
  )

  if (
    assessment.missingRecommendedSections.some(
      (section) =>
        presentTypes.has(
          section.sectionType,
        ),
    )
  ) {
    issues.push(
      'present_section_also_marked_missing',
    )
  }

  return [...new Set(issues)]
}
