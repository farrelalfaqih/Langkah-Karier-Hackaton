import type { CvReaderOutput } from '../schemas/cv-reader.schema'

// The reader may join wrapped lines, but it may not introduce new wording.
// Keep decimal punctuation so 1.5 and 15 remain different source tokens.
function sourceTokens(text: string): string[] {
  return text.normalize('NFKC').toLowerCase()
    .match(/[\p{L}\p{N}]+(?:[.,][\p{L}\p{N}]+)*/gu) ?? []
}

function sourcePhraseSet(source: string): Set<string> {
  const sourceWords = sourceTokens(source)
  const sourcePhrases = new Set<string>()
  for (let length = 1; length <= 4; length += 1) {
    for (let index = 0; index <= sourceWords.length - length; index += 1) {
      sourcePhrases.add(sourceWords.slice(index, index + length).join(' '))
    }
  }

  return sourcePhrases
}

function hasEverySourcePhrase(content: string, sourcePhrases: Set<string>): boolean {
  return content.split(/\r?\n/).every(line => {
    const words = sourceTokens(line)
    if (words.length === 0) return true
    const width = Math.min(4, words.length)
    for (let index = 0; index <= words.length - width; index += 1) {
      if (!sourcePhrases.has(words.slice(index, index + width).join(' '))) return false
    }
    return true
  })
}

/**
 * Jika model meringkas `section.content` (mis. saat repair) padahal semua
 * `entries` sudah utuh dan cocok dengan teks PDF, rekonstruksi `section.content`
 * dari gabungan `entries` agar anti-halusinasi tetap terjaga tanpa false fail.
 */
export function reconcileSummarizedSectionContent(
  nativeText: string,
  reader: CvReaderOutput,
): CvReaderOutput {
  if (nativeText.trim().length < 100) return reader
  const sourcePhrases = sourcePhraseSet(nativeText)
  let changed = false

  const sections = reader.sections.map(section => {
    if (section.entries.length === 0) return section
    if (hasEverySourcePhrase(section.content, sourcePhrases)) return section
    const entriesValid = section.entries.every(entry => hasEverySourcePhrase(entry.content, sourcePhrases))
    if (!entriesValid) return section

    changed = true
    const rebuilt = section.entries
      .map(entry => [entry.label, entry.organization, entry.dateRange, entry.content].filter(Boolean).join('\n'))
      .join('\n\n')
    return { ...section, content: rebuilt }
  })

  return changed ? { ...reader, sections } : reader
}

function hasEverySourceWord(content: string, sourcePhrases: Set<string>): boolean {
  return sourceTokens(content).every(word => sourcePhrases.has(word))
}

/** Validate wording of structured content against the PDF parser's text layer. */
export function inspectReaderSource(
  nativeText: string,
  reader: CvReaderOutput,
): string[] {
  if (nativeText.trim().length < 100) return [] // visual/scanned path
  const issues: string[] = []
  const sourcePhrases = sourcePhraseSet(nativeText)
  for (const section of reader.sections) {
    const isSkillsSection = section.semanticTypes.includes('skills')
      || /\b(?:skills?|keahlian|keterampilan|kompetensi|tools?)\b/i.test(section.originalTitle)
    const sectionGrounded = isSkillsSection
      ? hasEverySourceWord(section.content, sourcePhrases)
      : hasEverySourcePhrase(section.content, sourcePhrases)
    if (!sectionGrounded) {
      issues.push(`section_content_not_in_pdf:${section.order}`)
    }
    for (const entry of section.entries) {
      const entryGrounded = (isSkillsSection || sectionGrounded)
        ? hasEverySourceWord(entry.content, sourcePhrases)
        : hasEverySourcePhrase(entry.content, sourcePhrases)
      if (!entryGrounded) {
        issues.push(`entry_content_not_in_pdf:${section.order}:${entry.order}`)
      }
    }
  }
  return issues
}
