import {
  Code2Icon,
  GlobeIcon,
  LinkIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
} from 'lucide-react'

import { cn } from '@/lib/utils'
import { getResumeSectionOrder } from '../lib/section-order'
import type {
  ResumeCertification,
  ResumeContent,
  ResumeDateFormat,
  ResumeEducation,
  ResumeExperience,
  ResumeLanguage,
  ResumeOrganization,
  ResumeProject,
  ResumeTemplateKey,
} from '../types'

interface ResumePreviewProps {
  content: ResumeContent
  templateKey: ResumeTemplateKey
  compact?: boolean
  thumbnail?: boolean
  interactive?: boolean
}

type Accent = 'ink' | 'blue'

function cleanLines(value: string) {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^[•●▪◦\-*–—]\s*/, ''))
    .filter(Boolean)
}

const MONTH_NAMES = {
  id: {
    long: ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'],
    short: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
  },
  en: {
    long: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    short: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  },
}

const LABELS = {
  summary: { id: 'Ringkasan Profil', en: 'Profile Summary' },
  experience: { id: 'Pengalaman Kerja', en: 'Work Experience' },
  education: { id: 'Pendidikan', en: 'Education' },
  organization: { id: 'Organisasi & Relawan', en: 'Organizations & Volunteering' },
  skills: { id: 'Keahlian', en: 'Skills' },
  languages: { id: 'Bahasa', en: 'Languages' },
  certifications: { id: 'Sertifikasi', en: 'Certifications' },
  projects: { id: 'Proyek', en: 'Projects' },
  contact: { id: 'Kontak', en: 'Contact' },
} as const

function label(key: keyof typeof LABELS, language: ResumeLanguage) {
  return LABELS[key][language]
}

const FIELD_NAMES: Record<string, { id: string; en: string }> = {
  'sistem informasi': { id: 'Sistem Informasi', en: 'Information Systems' },
  'system information': { id: 'Sistem Informasi', en: 'Information Systems' },
  'information system': { id: 'Sistem Informasi', en: 'Information Systems' },
  'information systems': { id: 'Sistem Informasi', en: 'Information Systems' },
  'ilmu komputer': { id: 'Ilmu Komputer', en: 'Computer Science' },
  'computer science': { id: 'Ilmu Komputer', en: 'Computer Science' },
  akuntansi: { id: 'Akuntansi', en: 'Accounting' },
  accounting: { id: 'Akuntansi', en: 'Accounting' },
  manajemen: { id: 'Manajemen', en: 'Management' },
  management: { id: 'Manajemen', en: 'Management' },
  'teknik industri': { id: 'Teknik Industri', en: 'Industrial Engineering' },
  'industrial engineering': { id: 'Teknik Industri', en: 'Industrial Engineering' },
}

const ENGLISH_EXPERIENCE_TYPES: Record<string, string> = {
  'Pekerjaan Tetap': 'Full-Time',
  Kontrak: 'Contract',
  Magang: 'Internship',
  PKL: 'Work Placement',
  Lainnya: 'Other',
}

function formatEducationTitle(item: ResumeEducation, language: ResumeLanguage) {
  const degree = item.degree.trim()
  const rawField = item.field.trim()
  const field = FIELD_NAMES[rawField.toLowerCase().replace(/\s+/g, ' ')]?.[language] ?? rawField
  const level = degree.toUpperCase()

  if (['S1', 'SARJANA', 'BACHELOR', "BACHELOR'S DEGREE"].includes(level)) return field ? `${language === 'en' ? 'Bachelor of' : 'Sarjana'} ${field}` : language === 'en' ? "Bachelor's Degree" : 'Sarjana'
  if (['S2', 'MAGISTER', 'MASTER', "MASTER'S DEGREE"].includes(level)) return field ? `${language === 'en' ? 'Master of' : 'Magister'} ${field}` : language === 'en' ? "Master's Degree" : 'Magister'
  if (['S3', 'DOKTOR', 'DOCTORATE'].includes(level)) return field ? `${language === 'en' ? 'Doctorate in' : 'Doktor'} ${field}` : language === 'en' ? 'Doctoral Degree' : 'Doktor'
  if (level === 'D4') return field ? `${language === 'en' ? "Applied Bachelor's Degree in" : 'Sarjana Terapan'} ${field}` : language === 'en' ? "Applied Bachelor's Degree" : 'Sarjana Terapan'
  if (/^D[1-3]$/.test(level)) return field ? `${language === 'en' ? `Diploma ${level.slice(1)} in` : `Diploma ${level.slice(1)}`} ${field}` : `Diploma ${level.slice(1)}`

  if (degree && field) return degree.toLowerCase().includes(field.toLowerCase()) ? degree : `${degree} — ${field}`
  return degree || field || item.institution || label('education', language)
}

function formatResumeDate(value: string, dateFormat: ResumeDateFormat, language: ResumeLanguage) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value)
  if (!match) return value

  const year = match[1]
  const monthIndex = Number(match[2]) - 1
  if (dateFormat === 'month-year-numeric') return `${match[2]}/${year}`
  return `${dateFormat === 'month-year-short' ? MONTH_NAMES[language].short[monthIndex] : MONTH_NAMES[language].long[monthIndex]} ${year}`
}

function period(start: string, end: string, current: boolean, dateFormat: ResumeDateFormat, language: ResumeLanguage) {
  if (!start && !end && !current) return ''
  return [formatResumeDate(start, dateFormat, language), current ? language === 'en' ? 'Present' : 'Sekarang' : formatResumeDate(end, dateFormat, language)].filter(Boolean).join(' – ')
}

function SectionHeading({ children, accent = 'ink', serif = false }: {
  children: React.ReactNode
  accent?: Accent
  serif?: boolean
}) {
  return (
    <div className="mb-2 border-b border-[color:var(--hx-dbe3ed)] pb-1">
      <h3 className={cn(
        'text-[12pt] font-extrabold uppercase tracking-[0.1em]',
        accent === 'blue' ? 'text-[color:var(--hx-0964bd)]' : 'text-[color:var(--hx-111d35)]',
        serif && 'font-serif',
      )}>
        {children}
      </h3>
    </div>
  )
}

function Description({ value, bullets = true, paragraph = false }: {
  value: string
  bullets?: boolean
  paragraph?: boolean
}) {
  const lines = cleanLines(value)
  if (lines.length === 0) return null

  // Gaya paragraf: baris-baris poin digabung menjadi satu narasi mengalir.
  if (paragraph) {
    return <p className="mt-1 text-justify text-[11pt] leading-[1.45] text-[color:var(--hx-252b35)]">{lines.join(' ')}</p>
  }

  if (!bullets || lines.length === 1) {
    return <p className="mt-1 whitespace-pre-line text-justify text-[11pt] leading-[1.45] text-[color:var(--hx-252b35)]">{lines.join('\n')}</p>
  }

  return (
    <ul className="mt-1 list-disc space-y-0.5 pl-5 text-justify text-[11pt] leading-[1.4] text-[color:var(--hx-252b35)] marker:text-current">
      {lines.map((line, index) => <li key={`${line}-${index}`}>{line}</li>)}
    </ul>
  )
}

function ExperienceList({ items, dateFormat, language, blueBullets = false, paragraph = false }: {
  items: ResumeExperience[]
  dateFormat: ResumeDateFormat
  language: ResumeLanguage
  blueBullets?: boolean
  paragraph?: boolean
}) {
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <article key={item.id} className="resume-flow-entry break-inside-avoid">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[12pt] font-bold leading-tight text-[color:var(--hx-111827)]">{item.role || (language === 'en' ? 'Role' : 'Nama Posisi')}</p>
              <p className="mt-0.5 text-[10pt] font-semibold leading-tight text-[color:var(--hx-303744)]">
                {[item.company || (language === 'en' ? 'Company' : 'Nama Perusahaan'), language === 'en' ? ENGLISH_EXPERIENCE_TYPES[item.experienceType ?? ''] ?? item.experienceType : item.experienceType].filter(Boolean).join('  |  ')}
              </p>
            </div>
            <p className="shrink-0 text-right text-[9.5pt] leading-tight text-[color:var(--hx-3f4857)]">
              {period(item.startDate, item.endDate, item.current, dateFormat, language)}
            </p>
          </div>
          <div className={cn(blueBullets && '[&_li::marker]:text-[color:var(--hx-0871ce)]')}>
            <Description value={item.description} paragraph={paragraph} />
          </div>
        </article>
      ))}
    </div>
  )
}

function OrganizationList({ items, dateFormat, language, blueBullets = false, paragraph = false }: {
  items: ResumeOrganization[]
  dateFormat: ResumeDateFormat
  language: ResumeLanguage
  blueBullets?: boolean
  paragraph?: boolean
}) {
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <article key={item.id} className="resume-flow-entry break-inside-avoid">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[12pt] font-bold leading-tight text-[color:var(--hx-111827)]">{item.role || (language === 'en' ? 'Role' : 'Posisi / Peran')}</p>
              <p className="mt-0.5 text-[10pt] font-semibold leading-tight text-[color:var(--hx-303744)]">{item.organization || (language === 'en' ? 'Organization' : 'Nama Organisasi')}</p>
            </div>
            <p className="shrink-0 text-right text-[9.5pt] leading-tight text-[color:var(--hx-3f4857)]">{period(item.startDate, item.endDate, item.current, dateFormat, language)}</p>
          </div>
          <div className={cn(blueBullets && '[&_li::marker]:text-[color:var(--hx-0871ce)]')}><Description value={item.description} paragraph={paragraph} /></div>
        </article>
      ))}
    </div>
  )
}

function EducationList({ items, dateFormat, language }: { items: ResumeEducation[]; dateFormat: ResumeDateFormat; language: ResumeLanguage }) {
  return (
    <div className="space-y-2.5">
      {items.map((item) => (
        <article key={item.id} className="break-inside-avoid">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[12pt] font-bold leading-tight text-[color:var(--hx-111827)]">
                {formatEducationTitle(item, language)}
              </p>
              <p className="mt-0.5 text-[10pt] text-[color:var(--hx-303744)]">
                {item.institution && [item.institution, item.description].filter(Boolean).join('  |  ')}
              </p>
            </div>
            <p className="shrink-0 text-[9.5pt] text-[color:var(--hx-3f4857)]">{period(item.startYear, item.endYear, false, dateFormat, language)}</p>
          </div>
        </article>
      ))}
    </div>
  )
}

function ProjectList({ items, language, blueBullets = false, paragraph = false }: {
  items: ResumeProject[]
  language: ResumeLanguage
  blueBullets?: boolean
  paragraph?: boolean
}) {
  return (
    <div className="space-y-2.5">
      {items.map((item) => (
        <article key={item.id} className="resume-flow-entry break-inside-avoid">
          <div className="flex items-start justify-between gap-4">
            <p className="text-[12pt] font-bold leading-tight text-[color:var(--hx-111827)]">
              {item.name || (language === 'en' ? 'Project' : 'Nama Proyek')}{item.role ? ` — ${item.role}` : ''}
            </p>
            {item.link && <p className="max-w-[35%] truncate text-[9pt] text-[color:var(--hx-4b5563)]">{item.link}</p>}
          </div>
          <div className={cn(blueBullets && '[&_li::marker]:text-[color:var(--hx-0871ce)]')}>
            <Description value={item.description} paragraph={paragraph} />
          </div>
        </article>
      ))}
    </div>
  )
}

function CertificationList({ items, dateFormat, language, blueBullets = false }: { items: ResumeCertification[]; dateFormat: ResumeDateFormat; language: ResumeLanguage; blueBullets?: boolean }) {
  return (
    <ul className={cn('list-disc space-y-1 pl-5 text-[11pt] leading-[1.35] text-[color:var(--hx-252b35)]', blueBullets && 'marker:text-[color:var(--hx-0871ce)]')}>
      {items.map((item) => (
        <li key={item.id} className="break-inside-avoid">
          <strong>{item.name}</strong>
          {item.issuer ? ` — ${item.issuer}` : ''}
          {item.year ? ` | ${formatResumeDate(item.year, dateFormat, language)}` : ''}
        </li>
      ))}
    </ul>
  )
}

function ContactItems({ content, vertical = false, blue = false, interactive = true }: {
  content: ResumeContent
  vertical?: boolean
  blue?: boolean
  interactive?: boolean
}) {
  const externalUrl = (value: string) => /^https?:\/\//i.test(value) ? value : `https://${value}`
  const items = [
    { value: content.personal.location, icon: MapPinIcon, label: content.personal.location, href: '' },
    { value: content.personal.email, icon: MailIcon, label: content.personal.email, href: `mailto:${content.personal.email}` },
    { value: content.personal.phone, icon: PhoneIcon, label: content.personal.phone, href: `tel:${content.personal.phone.replace(/\s+/g, '')}` },
    { value: content.personal.linkedin, icon: LinkIcon, label: 'LinkedIn', href: content.personal.linkedin ? externalUrl(content.personal.linkedin) : '' },
    { value: content.personal.github, icon: Code2Icon, label: 'GitHub', href: content.personal.github ? externalUrl(content.personal.github) : '' },
    { value: content.personal.website, icon: GlobeIcon, label: 'Portfolio', href: content.personal.website ? externalUrl(content.personal.website) : '' },
    ...content.links.map((value, index) => ({ value, icon: GlobeIcon, label: `Portfolio ${index + 2}`, href: externalUrl(value) })),
  ].filter((item) => item.value)

  if (!vertical) {
    return (
      <div className="flex flex-wrap items-center justify-center gap-y-1 text-[9.5pt] text-[color:var(--hx-263141)]">
        {items.map((item, index) => (
          <span key={`${item.value}-${index}`} className="inline-flex items-center">
            {index > 0 && <span className="mx-1.5 text-slate-400">|</span>}
            {item.href && interactive ? <a href={item.href} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-2">{item.label}</a> : item.label}
          </span>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-1.5 text-[9.5pt] text-[color:var(--hx-263141)]">
      {items.map(({ value, icon: Icon, label, href }, index) => (
        <p key={`${value}-${index}`} className="flex min-w-0 items-center gap-1.5">
          <Icon className={cn('h-2.5 w-2.5 shrink-0', blue ? 'text-[color:var(--hx-0871ce)]' : 'text-[color:var(--hx-111827)]')} />
          {href && interactive ? <a href={href} target="_blank" rel="noreferrer" className="break-all font-medium underline underline-offset-2">{label}</a> : <span className="break-all">{label}</span>}
        </p>
      ))}
    </div>
  )
}

function SkillsRows({ content }: { content: ResumeContent }) {
  const rows = [
    { label: label('skills', content.language), values: content.skills },
    { label: label('languages', content.language), values: content.languages },
  ].filter((row) => row.values.length > 0)

  return (
    <div className="space-y-1 text-[11pt] leading-[1.35] text-[color:var(--hx-252b35)]">
      {rows.map((row) => (
        <div key={row.label} className="grid grid-cols-[82px_1fr] gap-2">
          <strong>{row.label}:</strong>
          <span>{row.values.join(', ')}</span>
        </div>
      ))}
    </div>
  )
}

function FullWidthSections({ content, accent = 'ink', serif = false, blueBullets = false }: {
  content: ResumeContent
  accent?: Accent
  serif?: boolean
  blueBullets?: boolean
}) {
  const sections = {
    summary: content.summary && (
      <section key="summary">
        <SectionHeading accent={accent} serif={serif}>{label('summary', content.language)}</SectionHeading>
        <Description value={content.summary} bullets={false} />
      </section>
    ),
    experience: content.experiences.length > 0 && (
      <section key="experience">
        <SectionHeading accent={accent} serif={serif}>{label('experience', content.language)}</SectionHeading>
        <ExperienceList items={content.experiences} dateFormat={content.dateFormat} language={content.language} blueBullets={blueBullets} paragraph={content.experienceFormat === 'paragraph'} />
      </section>
    ),
    skills: (content.skills.length > 0 || content.languages.length > 0) && (
      <section key="skills">
        <SectionHeading accent={accent} serif={serif}>{label('skills', content.language)}</SectionHeading>
        <SkillsRows content={content} />
      </section>
    ),
    projects: content.projects.length > 0 && (
      <section key="projects">
        <SectionHeading accent={accent} serif={serif}>{label('projects', content.language)}</SectionHeading>
        <ProjectList items={content.projects} language={content.language} blueBullets={blueBullets} paragraph={content.projectFormat === 'paragraph'} />
      </section>
    ),
    organizations: content.organizations.length > 0 && (
      <section key="organizations">
        <SectionHeading accent={accent} serif={serif}>{label('organization', content.language)}</SectionHeading>
        <OrganizationList items={content.organizations} dateFormat={content.dateFormat} language={content.language} blueBullets={blueBullets} paragraph={content.organizationFormat === 'paragraph'} />
      </section>
    ),
    education: content.education.length > 0 && (
      <section key="education">
        <SectionHeading accent={accent} serif={serif}>{label('education', content.language)}</SectionHeading>
        <EducationList items={content.education} dateFormat={content.dateFormat} language={content.language} />
      </section>
    ),
    certifications: content.certifications.length > 0 && (
      <section key="certifications">
        <SectionHeading accent={accent} serif={serif}>{label('certifications', content.language)}</SectionHeading>
        <CertificationList items={content.certifications} dateFormat={content.dateFormat} language={content.language} blueBullets={blueBullets} />
      </section>
    ),
  }

  return (
    <div className="space-y-3.5">
      {getResumeSectionOrder(content).map((key) => sections[key])}
    </div>
  )
}

function ProfessionalTemplate({ content, interactive = true }: { content: ResumeContent; interactive?: boolean }) {
  return (
    <div className="h-full px-[6%] py-[4.5%] font-serif">
      <header className="mb-3 text-center">
        <h2 className="text-[24pt] font-bold leading-none tracking-tight text-[color:var(--hx-0b1220)]">
          {content.personal.fullName || (content.language === 'en' ? 'Full Name' : 'Nama Lengkap')}
        </h2>
        <p className="mt-1.5 text-[11pt] tracking-wide text-[color:var(--hx-111827)]">{content.target.role || (content.language === 'en' ? 'Target Role' : 'Target Posisi')}</p>
        <div className="mt-2 border-b border-slate-400 pb-2 font-sans">
          <ContactItems content={content} interactive={interactive} />
        </div>
      </header>
      <FullWidthSections content={content} serif />
    </div>
  )
}

function ModernTemplate({ content, interactive = true }: { content: ResumeContent; interactive?: boolean }) {
  return (
    <div className="grid h-full grid-cols-[27%_73%] font-sans">
      <aside className="border-r border-slate-300 px-[7%] py-[6%]">
        <header>
          <h2 className="text-[21pt] font-extrabold leading-tight text-[color:var(--hx-101827)]">
            {content.personal.fullName || (content.language === 'en' ? 'Full Name' : 'Nama Lengkap')}
          </h2>
          <p className="mt-1 text-[11pt] uppercase tracking-[0.16em] text-[color:var(--hx-1f2937)]">{content.target.role || (content.language === 'en' ? 'Target Role' : 'Target Posisi')}</p>
        </header>
        <div className="mt-5 space-y-5">
          <section>
            <SectionHeading accent="blue">{label('contact', content.language)}</SectionHeading>
            <ContactItems content={content} vertical blue interactive={interactive} />
          </section>
        </div>
      </aside>
      <main className="px-[5%] py-[4%]">
        <FullWidthSections content={content} accent="blue" blueBullets />
      </main>
    </div>
  )
}

function MinimalistTemplate({ content, interactive = true }: { content: ResumeContent; interactive?: boolean }) {
  return (
    <div className="h-full px-[5%] py-[4.5%] font-sans">
      <header className="mb-4 grid grid-cols-[1fr_36%] items-start gap-5 border-b border-slate-400 pb-3">
        <div>
          <h2 className="text-[24pt] font-serif font-bold leading-none tracking-tight text-[color:var(--hx-101827)]">
            {content.personal.fullName || (content.language === 'en' ? 'Full Name' : 'Nama Lengkap')}
          </h2>
          <p className="mt-1.5 text-[11pt] uppercase tracking-[0.22em] text-[color:var(--hx-111827)]">{content.target.role || (content.language === 'en' ? 'Target Role' : 'Target Posisi')}</p>
        </div>
        <ContactItems content={content} vertical interactive={interactive} />
      </header>
      <FullWidthSections content={content} serif />
    </div>
  )
}

function CreativeTemplate({ content, interactive = true }: { content: ResumeContent; interactive?: boolean }) {
  const nameParts = (content.personal.fullName || (content.language === 'en' ? 'Full Name' : 'Nama Lengkap')).trim().split(/\s+/)
  const lastName = nameParts.length > 1 ? nameParts.pop() : null

  return (
    <div className="h-full px-[5%] py-[4.5%] font-sans">
      <header className="mb-4 grid grid-cols-[1fr_36%] items-start gap-5">
        <div>
          <h2 className="text-[24pt] font-extrabold leading-none tracking-tight text-[color:var(--hx-101827)]">
            {nameParts.join(' ')}{lastName && <> <span className="text-[color:var(--hx-0964bd)]">{lastName}</span></>}
          </h2>
          <p className="mt-1.5 text-[11pt] uppercase tracking-[0.22em] text-[color:var(--hx-111827)]">{content.target.role || (content.language === 'en' ? 'Target Role' : 'Target Posisi')}</p>
        </div>
        <ContactItems content={content} vertical blue interactive={interactive} />
      </header>
      <FullWidthSections content={content} accent="blue" blueBullets />
    </div>
  )
}

export function ResumePreview({
  content,
  templateKey,
  compact = false,
  thumbnail = false,
  interactive = true,
}: ResumePreviewProps) {
  const page = (
    <>
      {templateKey === 'professional' && <ProfessionalTemplate content={content} interactive={interactive} />}
      {templateKey === 'modern' && <ModernTemplate content={content} interactive={interactive} />}
      {templateKey === 'minimalist' && <MinimalistTemplate content={content} interactive={interactive} />}
      {templateKey === 'creative' && <CreativeTemplate content={content} interactive={interactive} />}
    </>
  )

  if (thumbnail) {
    return (
      <div data-theme="light" className="relative mx-auto h-[247px] w-[175px] max-w-full overflow-hidden bg-white shadow-sm ring-1 ring-slate-200" aria-label="Contoh CV dengan data demonstrasi">
        <article className="absolute left-0 top-0 h-[1123px] w-[794px] origin-top-left scale-[0.22] overflow-hidden bg-white text-[color:var(--hx-111827)]">
          {page}
        </article>
      </div>
    )
  }

  if (compact) {
    return (
      <div data-theme="light" className="relative mx-auto h-[449px] w-[318px] max-w-full overflow-hidden bg-white shadow-sm ring-1 ring-slate-200" aria-label="Miniatur aktual CV ukuran A4">
        <article className="absolute left-0 top-0 h-[1123px] w-[794px] origin-top-left scale-[0.4] overflow-hidden bg-white text-[color:var(--hx-111827)]">
          {page}
        </article>
      </div>
    )
  }

  return (
    <article data-theme="light" className="resume-print-area mx-auto min-h-[1123px] w-full max-w-[794px] bg-white text-[color:var(--hx-111827)] shadow-sm">
      {page}
    </article>
  )
}
