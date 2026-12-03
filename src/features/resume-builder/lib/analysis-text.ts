import type { ResumeContent } from '../types'

function compact(values: Array<string | null | undefined>) {
  return values.map((value) => value?.trim()).filter(Boolean).join(' | ')
}

function lines(value: string) {
  return value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
}

export function formatResumeContentForAnalysis(content: ResumeContent): string {
  const sections: string[] = []
  const personal = compact([
    content.personal.fullName,
    content.personal.email,
    content.personal.phone,
    content.personal.location,
    content.personal.linkedin,
    content.personal.github,
    content.personal.website,
  ])

  if (personal) sections.push(`DATA DIRI\n${personal}`)
  if (content.summary.trim()) sections.push(`RINGKASAN PROFIL\n${content.summary.trim()}`)

  if (content.experiences.length > 0) {
    const rows = content.experiences.map((item) => {
      const heading = compact([
        item.role,
        item.company,
        item.location,
        compact([item.startDate, item.current ? 'Sekarang' : item.endDate]),
      ])
      return [heading, ...lines(item.description).map((line) => `- ${line}`)].filter(Boolean).join('\n')
    }).filter(Boolean)
    if (rows.length > 0) sections.push(`PENGALAMAN\n${rows.join('\n\n')}`)
  }

  if (content.education.length > 0) {
    const rows = content.education.map((item) => compact([
      item.degree,
      item.field,
      item.institution,
      compact([item.startYear, item.endYear]),
      item.description,
    ])).filter(Boolean)
    if (rows.length > 0) sections.push(`PENDIDIKAN\n${rows.map((row) => `- ${row}`).join('\n')}`)
  }

  if (content.skills.length > 0) sections.push(`KETERAMPILAN\n${content.skills.join(', ')}`)
  if (content.languages.length > 0) sections.push(`BAHASA\n${content.languages.join(', ')}`)

  if (content.organizations.length > 0) {
    const rows = content.organizations.map((item) => compact([
      item.role,
      item.organization,
      compact([item.startDate, item.current ? 'Sekarang' : item.endDate]),
      item.description,
    ])).filter(Boolean)
    if (rows.length > 0) sections.push(`ORGANISASI DAN RELAWAN\n${rows.map((row) => `- ${row}`).join('\n')}`)
  }

  if (content.projects.length > 0) {
    const rows = content.projects.map((item) => compact([item.name, item.role, item.link, item.description])).filter(Boolean)
    if (rows.length > 0) sections.push(`PROYEK\n${rows.map((row) => `- ${row}`).join('\n')}`)
  }

  if (content.certifications.length > 0) {
    const rows = content.certifications.map((item) => compact([item.name, item.issuer, item.year])).filter(Boolean)
    if (rows.length > 0) sections.push(`SERTIFIKASI\n${rows.map((row) => `- ${row}`).join('\n')}`)
  }

  if (content.links.length > 0) sections.push(`TAUTAN LAINNYA\n${content.links.join('\n')}`)

  return sections.join('\n\n').trim()
}
