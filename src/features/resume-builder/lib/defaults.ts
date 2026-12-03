import type { ResumeContent, ResumeTemplateKey } from '../types'

export function createEmptyResumeContent(input?: {
  email?: string | null
  fullName?: string | null
}): ResumeContent {
  return {
    schemaVersion: 1,
    dateFormat: 'month-year-long',
    language: 'id',
    experienceFormat: 'bullet',
    organizationFormat: 'bullet',
    projectFormat: 'bullet',
    target: {
      role: '',
      careerLevel: 'Fresh Graduate',
      jobDescription: '',
    },
    personal: {
      fullName: input?.fullName?.trim() ?? '',
      email: input?.email?.trim() ?? '',
      phone: '',
      location: '',
      linkedin: '',
      github: '',
      website: '',
    },
    summary: '',
    experiences: [],
    education: [],
    skills: [],
    languages: [],
    projects: [],
    certifications: [],
    organizations: [],
    links: [],
  }
}

export function applyProfileNameToResumeContent(
  content: ResumeContent,
  profileFullName: string | null | undefined,
): ResumeContent {
  const fullName = profileFullName?.trim()
  if (!fullName) return content

  return {
    ...content,
    personal: {
      ...content.personal,
      fullName,
    },
  }
}

/**
 * Data demonstrasi khusus preview pemilihan template.
 * Nilai ini tidak pernah disalin ke draft pengguna.
 */
export function createResumeTemplateSampleContent(): ResumeContent {
  return {
    schemaVersion: 1,
    dateFormat: 'month-year-long',
    language: 'id',
    experienceFormat: 'bullet',
    organizationFormat: 'bullet',
    projectFormat: 'bullet',
    target: {
      role: 'Product Manager',
      careerLevel: 'Mid-Level',
      jobDescription: '',
    },
    personal: {
      fullName: 'Andi Pratama',
      email: 'andi.pratama@email.com',
      phone: '+62 812 3456 7890',
      location: 'Jakarta, Indonesia',
      linkedin: 'linkedin.com/in/andipratama',
      github: '',
      website: '',
    },
    summary: 'Product Manager dengan pengalaman membangun produk digital yang berfokus pada kebutuhan pengguna dan pertumbuhan bisnis. Terbiasa bekerja lintas fungsi dengan tim desain, engineering, dan bisnis.',
    experiences: [
      {
        id: 'sample-experience-1',
        company: 'PT Teknologi Nusantara',
        role: 'Senior Product Manager',
        location: 'Jakarta',
        experienceType: 'Pekerjaan Tetap',
        startDate: '2022-01',
        endDate: '',
        current: true,
        description: 'Memimpin pengembangan produk dari riset hingga peluncuran\nMeningkatkan jumlah pengguna aktif sebesar 40% dalam 1 tahun\nBerkoordinasi dengan tim lintas fungsi untuk memastikan delivery tepat waktu',
      },
      {
        id: 'sample-experience-2',
        company: 'PT Solusi Digital Indonesia',
        role: 'Product Manager',
        location: 'Jakarta',
        experienceType: 'Pekerjaan Tetap',
        startDate: '2020-06',
        endDate: '2021-12',
        current: false,
        description: 'Mengelola roadmap produk dan prioritas fitur\nMelakukan riset pasar dan analisis kompetitor\nBekerja sama dengan tim engineering dan desain untuk implementasi fitur',
      },
    ],
    education: [
      {
        id: 'sample-education-1',
        institution: 'Universitas Indonesia',
        degree: 'S1',
        field: 'Sistem Informasi',
        startYear: '2016-08',
        endYear: '2020-06',
        description: '',
      },
    ],
    skills: [
      'Product Management',
      'User Research',
      'Data Analysis',
      'Roadmap Planning',
      'Stakeholder Management',
      'Agile',
      'Figma',
      'SQL',
    ],
    languages: ['Bahasa Indonesia', 'English'],
    projects: [],
    certifications: [],
    organizations: [],
    links: [],
  }
}

export function normalizeTemplateKey(value: string | null | undefined): ResumeTemplateKey {
  if (value === 'modern' || value === 'minimalist' || value === 'creative') return value
  return 'professional'
}

export function calculateResumeCompletion(content: ResumeContent): number {
  const sections = [
    Boolean(content.target.role.trim()),
    Boolean(content.personal.fullName.trim() && content.personal.email.trim()),
    Boolean(content.summary.trim()),
    content.experiences.length > 0,
    content.education.length > 0,
    content.skills.length > 0,
    content.projects.length > 0 || content.certifications.length > 0,
    content.languages.length > 0 || content.links.length > 0 || content.organizations.length > 0,
  ]

  return Math.round((sections.filter(Boolean).length / sections.length) * 100)
}

