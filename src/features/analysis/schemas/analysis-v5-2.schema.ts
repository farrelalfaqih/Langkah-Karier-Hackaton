import { z } from 'zod'

/**
 * Skema Analisis CV Global Adaptif V5.2 (docs/RANCANGAN-ANALISIS-CV-V5.2.md).
 * Disimpan di `analyses.result` dengan discriminator `version: 'v5.2'`.
 * Tidak menyentuh skema legacy, v4, maupun v5 (V5.1).
 */

// ---------- konteks entry (master Bagian 6) ----------

export const V52EntryTypeSchema = z.enum(['work', 'internship', 'project', 'organization', 'research', 'volunteer', 'award'])
export const V52CareerLevelSchema = z.enum(['internship', 'fresh_graduate', 'junior', 'mid_level', 'senior'])

/** Entry yang dinilai dengan ARC. `award` tidak termasuk. */
export const V52_ACTIVITY_ENTRY_TYPES = ['work', 'internship', 'project', 'organization', 'research', 'volunteer'] as const

// ---------- ARC (master Bagian 8) ----------

export const V52EvidenceReliabilitySchema = z.enum(['source_exact', 'safe_normalization', 'semantic_inference', 'user_confirmed'])
export const V52PartStatusSchema = z.enum(['clear', 'partial', 'missing'])
export const V52ResultTypeSchema = z.enum(['output', 'outcome', 'impact', 'recognition', 'learning'])

export const V52ResultEvidenceSchema = z.object({
  type: V52ResultTypeSchema,
  label: z.string().trim().min(1).max(300),
  sourceSpanIds: z.array(z.string()).default([]),
  reliability: V52EvidenceReliabilitySchema.default('semantic_inference'),
})

export const V52ArcEvidenceSchema = z.object({
  action: z.object({
    status: V52PartStatusSchema,
    labels: z.array(z.string().trim().min(1).max(300)).default([]),
    methods: z.array(z.string().trim().min(1).max(120)).default([]),
    sourceSpanIds: z.array(z.string()).default([]),
  }),
  results: z.array(V52ResultEvidenceSchema).default([]),
  context: z.object({
    status: V52PartStatusSchema,
    labels: z.array(z.string().trim().min(1).max(300)).default([]),
    scopeEvidence: z.array(z.string().trim().min(1).max(200)).default([]),
    sourceSpanIds: z.array(z.string()).default([]),
  }),
})

/** Output gelombang 1A (Universal ARC). Satu item per entry aktivitas. */
export const V52ArcExtractionOutputSchema = z.object({
  entries: z.array(z.object({
    entryId: z.string().trim().min(1),
    leadsPeople: z.boolean().default(false),
    arc: V52ArcEvidenceSchema,
  })).default([]),
  profile: z.object({
    identity: z.string().trim().max(300).nullable().default(null),
    keyCompetencies: z.array(z.string().trim().min(1).max(120)).default([]),
    isGeneric: z.boolean().default(false),
  }).nullable().default(null),
  strengths: z.array(z.object({
    text: z.string().trim().min(1).max(240),
    sourceSpanIds: z.array(z.string()).default([]),
  })).default([]),
  /** Daftar nama skill persis dari DAFTAR SKILL kandidat yang terbukti dipakai secara makna/konteks. */
  matchedSkills: z.array(z.string().trim().min(1).max(120)).default([]),
  /** Contoh kalimat tujuan yang menyamar sebagai hasil di CV (maks. 5). */
  goalAsResultExamples: z.array(z.object({
    locationLabel: z.string().trim().min(1).max(120),
    phrase: z.string().trim().min(1).max(240),
    suggestion: z.string().trim().min(1).max(240),
  })).max(6).default([]),
  /** Klaim spesifik pada profil yang belum ditopang bukti di bagian pengalaman. */
  unverifiedProfileClaims: z.array(z.object({
    quote: z.string().trim().min(1).max(240),
    issue: z.string().trim().min(1).max(240),
  })).max(4).default([]),
})

// ---------- role fit (master Bagian 13) ----------

export const V52RequirementSourceSchema = z.enum(['job_description', 'user_defined', 'title_estimate'])
export const V52RequirementImportanceSchema = z.enum(['required', 'preferred', 'unclear'])
export const V52RequirementMatchSchema = z.enum(['proven', 'related', 'not_shown', 'cannot_assess'])

export const V52PositionRequirementSchema = z.object({
  id: z.string().trim().min(1),
  text: z.string().trim().min(1).max(240),
  importance: V52RequirementImportanceSchema.default('unclear'),
  source: V52RequirementSourceSchema,
})

/** Output gelombang 1B (Role Requirement Resolver). */
export const V52RequirementsOutputSchema = z.object({
  tooBroad: z.boolean().default(false),
  requirements: z.array(z.object({
    text: z.string().trim().min(1).max(240),
    importance: V52RequirementImportanceSchema.default('unclear'),
  })).max(8).default([]),
})

export const V52RoleFitResultSchema = z.object({
  source: V52RequirementSourceSchema,
  targetRole: z.string(),
  tooBroad: z.boolean(),
  requirements: z.array(V52PositionRequirementSchema.extend({
    match: V52RequirementMatchSchema,
    evidenceEntryIds: z.array(z.string()),
    /** Label bukti (entry, pendidikan, sertifikasi, keahlian) untuk ditampilkan. */
    evidenceLabels: z.array(z.string()).default([]),
    /** Ringkasan bukti 1 kalimat yang alami dan kontekstual terhadap kebutuhan. */
    evidenceNote: z.string().trim().max(240).nullable().optional().default(null),
    /** Saran singkat 1 kalimat untuk kebutuhan `related` atau `not_shown`. */
    tip: z.string().nullable().default(null),
  })),
})

/** Butir "Perbaikan kecil": temuan yang tidak masuk tindakan utama, satu baris. */
export const V52MinorFixSchema = z.object({
  code: z.string(),
  text: z.string(),
  entryIds: z.array(z.string()).default([]),
})

// ---------- temuan dan tindakan (master Bagian 15–21) ----------

export const V52FindingCategorySchema = z.enum([
  'parse', 'readability', 'profile', 'contribution', 'evidence',
  'relevance', 'completeness', 'consistency', 'credibility', 'privacy',
])
export const V52SeveritySchema = z.enum(['critical', 'high', 'medium', 'low'])

export const V52FindingSchema = z.object({
  id: z.string(),
  category: V52FindingCategorySchema,
  code: z.string(),
  severity: V52SeveritySchema,
  entryIds: z.array(z.string()),
  sourceSpanIds: z.array(z.string()),
  reliability: z.union([V52EvidenceReliabilitySchema, z.literal('deterministic')]),
  message: z.string(),
  fixHint: z.string(),
})

export const V52UniversalQuestionIdSchema = z.enum([
  'action_own_part', 'action_method', 'context_who', 'context_scope',
  'result_output', 'result_usage', 'result_measure', 'result_recognition',
])

export const V52UserQuestionSchema = z.object({
  id: V52UniversalQuestionIdSchema,
  entryId: z.string(),
  text: z.string(),
})

export const V52UserActionTypeSchema = z.enum(['tidy', 'clarify', 'strengthen', 'complete', 'align'])

export const V52UserActionSchema = z.object({
  id: z.string(),
  type: V52UserActionTypeSchema,
  title: z.string(),
  finding: z.string(),
  instruction: z.string(),
  reason: z.string(),
  entryIds: z.array(z.string()),
  findingCodes: z.array(z.string()),
  inputRequired: z.boolean(),
  optionalQuestions: z.array(V52UserQuestionSchema).max(2),
  actionButton: z.enum(['view_draft', 'apply', 'complete_data', 'view_evidence', 'skip']),
  /** Contoh pola kalimat ARC berpenanda [isi sesuai datamu] saat tindakan butuh input kandidat. */
  examplePattern: z.string().nullable().default(null),
  /** Catatan kontekstual dari isi CV kandidat mengapa prioritas ini krusial. */
  contextNote: z.string().nullable().default(null),
})

// ---------- draf aman (master Bagian 22–23) ----------

export const V52HighlightReasonSchema = z.enum([
  'terminology_equivalent', 'reasonable_inference', 'role_level', 'goal_as_result', 'new_entity',
])

export const V52RecruiterDiagnosisSchema = z.object({
  strengthSummary: z.string().trim().min(1).max(600),
  criticalWeakness: z.string().trim().min(1).max(600),
  upgradeImpact: z.string().trim().min(1).max(500),
})

export const V52SubstantiveGapSchema = z.object({
  title: z.string().trim().min(1).max(160),
  whyItMatters: z.string().trim().min(1).max(400),
  action: z.string().trim().min(1).max(400),
})

export const V52EntryCritiqueSchema = z.object({
  entryId: z.string().trim().min(1),
  whatWorks: z.string().trim().min(1).max(400),
  weakness: z.string().trim().min(1).max(400),
  howToElevate: z.string().trim().min(1).max(400),
})

export const V52SafeDraftSchema = z.object({
  draftId: z.string(),
  entryId: z.string(),
  /** Teks asli pengalaman sebelum ditulis ulang (opsional untuk kompatibilitas laporan lama). */
  beforeText: z.string().optional(),
  bullets: z.array(z.string()).min(1).max(6),
  /** Penjelasan 1–2 kalimat mengapa versi baru lebih kuat dibanding teks asli. */
  improvementNote: z.string().nullable().default(null),
  status: z.enum(['ready', 'review']),
  highlights: z.array(z.object({
    text: z.string(),
    reason: V52HighlightReasonSchema,
    note: z.string(),
  })),
  sourceSpanIds: z.array(z.string()),
})

export const V52ProfileDraftSchema = z.object({
  beforeText: z.string(),
  afterText: z.string().min(1).max(700),
  improvementNote: z.string().nullable().default(null),
  status: z.enum(['ready', 'review']),
  highlights: z.array(z.object({
    text: z.string(),
    reason: V52HighlightReasonSchema,
    note: z.string(),
  })).default([]),
})

export const V53ScreeningDecisionSchema = z.object({
  status: z.enum(['ready', 'shortlist_after_revision', 'needs_substantive_fix', 'needs_restructure']),
  headline: z.string().trim().min(1).max(320),
  summary: z.string().trim().min(1).max(900),
  blockingFactors: z.array(z.string().trim().min(1).max(420)).max(5).default([]),
  conclusion: z.string().trim().min(1).max(750),
  isConditionalWithoutJd: z.boolean().default(true),
})

export const V53AspectSummaryRowSchema = z.object({
  aspect: z.string().trim().min(1).max(120),
  status: z.enum(['kuat', 'cukup', 'perlu_diperbaiki', 'perlu_diverifikasi', 'belum_ada']),
  primaryEvidence: z.string().trim().min(1).max(380),
  note: z.string().trim().min(1).max(450),
})

export const V53TimelineAuditRowSchema = z.object({
  period: z.string().trim().min(1).max(100),
  activity: z.string().trim().min(1).max(200),
  hrNote: z.string().trim().min(1).max(300),
  kind: z.enum(['overlap', 'gap', 'missing_period', 'long_internship', 'normal']).default('normal'),
})

export const V53PriorityCategorySchema = z.enum([
  'unverified_claim',
  'missing_proven_skill',
  'role_gap',
  'weak_result',
  'structure',
  'profile',
  'timeline',
  'privacy',
  'contact_format',
  'typography',
  'other',
])

export const V53PriorityRowSchema = z.object({
  order: z.number().int().min(1).max(10),
  fix: z.string().trim().min(1).max(420),
  priority: z.enum(['high', 'medium', 'low']),
  category: V53PriorityCategorySchema.default('other'),
  reason: z.string().trim().min(1).max(500),
})

export const V53GoalAsResultExampleSchema = z.object({
  locationLabel: z.string().trim().min(1).max(120),
  phrase: z.string().trim().min(1).max(240),
  suggestion: z.string().trim().min(1).max(240),
})

export const V53SkillGroupSchema = z.object({
  category: z.string().trim().min(1).max(100),
  skills: z.array(z.string().trim().min(1).max(100)).default([]),
})

export const V53SectionAuditsSchema = z.object({
  header: z.object({
    priority: z.enum(['high', 'medium', 'low']).default('low'),
    whatWorks: z.array(z.string()).default([]),
    issues: z.array(z.string()).default([]),
    fixes: z.array(z.string()).default([]),
    exampleBlock: z.string().nullable().default(null),
  }).nullable().default(null),
  profile: z.object({
    priority: z.enum(['high', 'medium', 'low']).default('high'),
    unverifiedClaims: z.array(z.object({
      quote: z.string(),
      issue: z.string(),
      ifTrueAction: z.string(),
      ifFalseAction: z.string(),
    })).default([]),
    actionNotes: z.array(z.string()).default([]),
    readyParagraph: z.string().nullable().default(null),
  }).nullable().default(null),
  skillGroups: z.array(V53SkillGroupSchema).default([]),
  educationNotes: z.array(z.string()).default([]),
  certificationNotes: z.object({
    priority: z.enum(['high', 'medium', 'low']).default('low'),
    issues: z.array(z.string()).default([]),
    exampleBefore: z.string().nullable().default(null),
    exampleAfter: z.string().nullable().default(null),
  }).nullable().default(null),
  proportionNote: z.string().nullable().default(null),
})

export const V53FocusedArcStatementSchema = z.object({
  statement: z.string().trim().min(1).max(550),
  sourceSpanIds: z.array(z.string()).default([]),
  isVerbatim: z.boolean().default(false),
  actionLabel: z.enum(['jelas', 'sebagian', 'tidak_ada']),
  resultLevel: z.enum(['tidak_ada', 'tujuan', 'output', 'outcome', 'dampak']),
  contextLabel: z.enum(['kuat', 'sebagian', 'tidak_ada']),
  relevance: z.enum(['tinggi', 'sedang', 'rendah']),
  missingInfo: z.string().trim().min(1).max(420),
})

export const V53FocusedArcEntrySchema = z.object({
  entryId: z.string().trim().min(1),
  title: z.string().trim().min(1).max(240),
  period: z.string().nullable().default(null),
  isOrganization: z.boolean().default(false),
  statements: z.array(V53FocusedArcStatementSchema).default([]),
  conclusion: z.string().trim().min(1).max(650),
  reframeNote: z.string().nullable().default(null),
  beforeText: z.string(),
  cleanBullets: z.array(z.string()).default([]),
  guidedBullets: z.array(z.string()).default([]),
  optionalQuestions: z.array(z.string().trim().min(1).max(320)).max(3).default([]),
  status: z.enum(['ready', 'review']).default('ready'),
  highlights: z.array(z.object({
    text: z.string(),
    reason: V52HighlightReasonSchema,
    note: z.string(),
  })).default([]),
})

export const V53ConfirmationGroupSchema = z.object({
  groupTitle: z.string().trim().min(1).max(200),
  questions: z.array(z.string().trim().min(1).max(380)).min(1).max(6),
})

export const V53InterviewPrepItemSchema = z.object({
  question: z.string().trim().min(1).max(400),
  interviewerGoal: z.string().trim().min(1).max(420),
  expectedAnswerContains: z.string().trim().min(1).max(900),
})

export const V53StructuredChecklistSchema = z.object({
  highPriority: z.array(z.string()).default([]),
  mediumPriority: z.array(z.string()).default([]),
  lowPriority: z.array(z.string()).default([]),
  finalCheck: z.array(z.string()).default([]),
})

/** Output Gelombang 2A (Strategi HR, Audit Bagian, Skill Groups, Role Fit, & Interview). */
export const V53Wave2AOutputSchema = z.object({
  screeningDecision: V53ScreeningDecisionSchema.nullable().default(null),
  aspectSummary: z.array(V53AspectSummaryRowSchema).max(8).default([]),
  strengthGroups: z.array(z.object({
    title: z.string().trim().min(1).max(180),
    summary: z.string().trim().min(1).max(600),
    bullets: z.array(z.string().trim().min(1).max(320)).max(6).default([]),
  })).max(5).default([]),
  priorityTable: z.array(V53PriorityRowSchema).max(8).default([]),
  sectionAudits: V53SectionAuditsSchema.nullable().default(null),
  matches: z.array(z.object({
    requirementId: z.string().trim().min(1),
    match: V52RequirementMatchSchema,
    evidenceEntryIds: z.array(z.string()).default([]),
    evidenceNote: z.string().trim().max(240).nullable().default(null),
    tip: z.string().trim().max(260).nullable().default(null),
  })).default([]),
  interviewPrep: z.array(V53InterviewPrepItemSchema).max(7).default([]),
  structuredChecklist: V53StructuredChecklistSchema.nullable().default(null),
})

/** Output Gelombang 2B (ARC Terfokus, Clean & Guided Rewrites, & Pertanyaan Konfirmasi). */
export const V53Wave2BOutputSchema = z.object({
  focusedEntries: z.array(z.object({
    entryId: z.string().trim().min(1),
    statements: z.array(V53FocusedArcStatementSchema).default([]),
    conclusion: z.string().trim().min(1).max(650),
    reframeNote: z.string().nullable().default(null),
    cleanBullets: z.array(z.string().trim().min(1).max(600)).min(1).max(5),
    guidedBullets: z.array(z.string().trim().min(1).max(600)).min(1).max(5),
    optionalQuestions: z.array(z.string().trim().min(1).max(320)).max(3).default([]),
  })).default([]),
  confirmationGroups: z.array(V53ConfirmationGroupSchema).max(5).default([]),
})

/** Output gelombang 2 lama (tetap dipertahankan untuk kompatibilitas backward & test). */
export const V52DraftOutputSchema = z.object({
  recruiterVerdict: z.string().trim().min(1).max(900).nullable().default(null),
  recruiterDiagnosis: V52RecruiterDiagnosisSchema.nullable().default(null),
  substantiveGaps: z.array(V52SubstantiveGapSchema).max(3).default([]),
  entryCritiques: z.array(V52EntryCritiqueSchema).default([]),
  priorityNotes: z.array(z.object({
    actionId: z.string().trim().min(1),
    contextNote: z.string().trim().min(1).max(400),
  })).default([]),
  profileDraft: z.string().trim().min(1).max(700).nullable().default(null),
  profileImprovementNote: z.string().trim().max(400).nullable().default(null),
  drafts: z.array(z.object({
    entryId: z.string().trim().min(1),
    bullets: z.array(z.string().trim().min(1).max(450)).min(1).max(6),
    improvementNote: z.string().trim().max(400).nullable().default(null),
    terminologyEquivalents: z.array(z.string().trim().min(1).max(80)).default([]),
  })).default([]),
  matches: z.array(z.object({
    requirementId: z.string().trim().min(1),
    match: V52RequirementMatchSchema,
    evidenceEntryIds: z.array(z.string()).default([]),
    tip: z.string().trim().max(260).nullable().default(null),
  })).default([]),
})

export const V52GuardrailInterventionSchema = z.object({
  rule: z.string(),
  action: z.enum(['removed', 'restored', 'flagged', 'repaired']),
  entryId: z.string(),
  before: z.string(),
  after: z.string(),
})

// ---------- ringkasan dan status (master Bagian 24) ----------

export const V52EvidenceSummarySchema = z.object({
  activityEntries: z.number().int().min(0),
  clear: z.number().int().min(0),
  partial: z.number().int().min(0),
  unclear: z.number().int().min(0),
})

export const V52CvStatusSchema = z.enum([
  'strong_and_ready', 'strong_needs_polish', 'needs_focused_revision', 'needs_major_revision', 'document_issue',
])

export const V52EntryAssessmentSchema = z.object({
  entryId: z.string(),
  entryType: V52EntryTypeSchema,
  label: z.string(),
  organization: z.string().nullable(),
  dateRange: z.string().nullable(),
  isPrimary: z.boolean(),
  leadsPeople: z.boolean(),
  arc: V52ArcEvidenceSchema,
  evidenceClarity: z.enum(['clear', 'partial', 'unclear']),
  writingReadiness: z.enum(['ready', 'needs_editing']),
  roleRelevance: z.enum(['direct', 'related', 'supporting', 'low']).optional(),
  missingParts: z.array(z.enum(['action', 'result', 'context'])),
  questionIds: z.array(V52UniversalQuestionIdSchema),
})

export const GlobalCvAnalysisV52Schema = z.object({
  version: z.literal('v5.2'),
  candidateContext: z.object({
    careerLevel: V52CareerLevelSchema,
    targetRole: z.string(),
    hasJobDescription: z.boolean(),
    levelNote: z.string().nullable(),
  }),
  documentHealth: z.object({
    readable: z.boolean(),
    source: z.enum(['native', 'ocr', 'vision']),
    warnings: z.array(z.string()),
  }),
  evidenceSummary: V52EvidenceSummarySchema,
  cvStatus: V52CvStatusSchema,
  recruiterVerdict: z.string().nullable().default(null),
  recruiterDiagnosis: V52RecruiterDiagnosisSchema.nullable().default(null),
  strengths: z.array(z.object({ text: z.string(), sourceSpanIds: z.array(z.string()) })).max(5),
  entries: z.array(V52EntryAssessmentSchema),
  entryCritiques: z.array(V52EntryCritiqueSchema).default([]),
  roleFit: V52RoleFitResultSchema.nullable(),
  findings: z.array(V52FindingSchema),
  priorities: z.array(V52UserActionSchema).max(3),
  substantiveGaps: z.array(V52SubstantiveGapSchema).max(3).default([]),
  minorFixes: z.array(V52MinorFixSchema).max(5).default([]),
  profileDraft: V52ProfileDraftSchema.nullable().default(null),
  safeDrafts: z.array(V52SafeDraftSchema).max(4),
  draftsStatus: z.enum(['ready', 'unavailable', 'not_needed']),
  // ---- Field V5.3 ARC Terfokus (opsional/default, 0 migrasi DB) ----
  screeningDecision: V53ScreeningDecisionSchema.nullable().default(null),
  aspectSummary: z.array(V53AspectSummaryRowSchema).max(8).default([]),
  strengthGroups: z.array(z.object({
    title: z.string(),
    summary: z.string(),
    bullets: z.array(z.string()).default([]),
  })).max(5).default([]),
  priorityTable: z.array(V53PriorityRowSchema).max(8).default([]),
  timelineAudit: z.array(V53TimelineAuditRowSchema).default([]),
  sectionAudits: V53SectionAuditsSchema.nullable().default(null),
  focusedArcEntries: z.array(V53FocusedArcEntrySchema).max(4).default([]),
  goalAsResultExamples: z.array(V53GoalAsResultExampleSchema).max(6).default([]),
  confirmationGroups: z.array(V53ConfirmationGroupSchema).max(5).default([]),
  interviewPrep: z.array(V53InterviewPrepItemSchema).max(7).default([]),
  structuredChecklist: V53StructuredChecklistSchema.nullable().default(null),
  provenance: z.object({
    rubricVersion: z.literal('v5.2'),
    promptVersion: z.string(),
    validatorVersion: z.string(),
    guardrailInterventions: z.array(V52GuardrailInterventionSchema),
  }),
})

export type V52EntryType = z.infer<typeof V52EntryTypeSchema>
export type V52CareerLevel = z.infer<typeof V52CareerLevelSchema>
export type V52ArcEvidence = z.infer<typeof V52ArcEvidenceSchema>
export type V52ResultEvidence = z.infer<typeof V52ResultEvidenceSchema>
export type V52ArcExtractionOutput = z.infer<typeof V52ArcExtractionOutputSchema>
export type V52RequirementsOutput = z.infer<typeof V52RequirementsOutputSchema>
export type V52PositionRequirement = z.infer<typeof V52PositionRequirementSchema>
export type V52RoleFitResult = z.infer<typeof V52RoleFitResultSchema>
export type V52Finding = z.infer<typeof V52FindingSchema>
export type V52UserQuestion = z.infer<typeof V52UserQuestionSchema>
export type V52UniversalQuestionId = z.infer<typeof V52UniversalQuestionIdSchema>
export type V52UserAction = z.infer<typeof V52UserActionSchema>
export type V52UserActionType = z.infer<typeof V52UserActionTypeSchema>
export type V52SafeDraft = z.infer<typeof V52SafeDraftSchema>
export type V52ProfileDraft = z.infer<typeof V52ProfileDraftSchema>
export type V52RecruiterDiagnosis = z.infer<typeof V52RecruiterDiagnosisSchema>
export type V52SubstantiveGap = z.infer<typeof V52SubstantiveGapSchema>
export type V52EntryCritique = z.infer<typeof V52EntryCritiqueSchema>
export type V53ScreeningDecision = z.infer<typeof V53ScreeningDecisionSchema>
export type V53AspectSummaryRow = z.infer<typeof V53AspectSummaryRowSchema>
export type V53TimelineAuditRow = z.infer<typeof V53TimelineAuditRowSchema>
export type V53PriorityCategory = z.infer<typeof V53PriorityCategorySchema>
export type V53PriorityRow = z.infer<typeof V53PriorityRowSchema>
export type V53GoalAsResultExample = z.infer<typeof V53GoalAsResultExampleSchema>
export type V53SkillGroup = z.infer<typeof V53SkillGroupSchema>
export type V53SectionAudits = z.infer<typeof V53SectionAuditsSchema>
export type V53FocusedArcStatement = z.infer<typeof V53FocusedArcStatementSchema>
export type V53FocusedArcEntry = z.infer<typeof V53FocusedArcEntrySchema>
export type V53ConfirmationGroup = z.infer<typeof V53ConfirmationGroupSchema>
export type V53InterviewPrepItem = z.infer<typeof V53InterviewPrepItemSchema>
export type V53StructuredChecklist = z.infer<typeof V53StructuredChecklistSchema>
export type V53Wave2AOutput = z.infer<typeof V53Wave2AOutputSchema>
export type V53Wave2BOutput = z.infer<typeof V53Wave2BOutputSchema>
export type V52DraftOutput = z.infer<typeof V52DraftOutputSchema>
export type V52GuardrailIntervention = z.infer<typeof V52GuardrailInterventionSchema>
export type V52EvidenceSummary = z.infer<typeof V52EvidenceSummarySchema>
export type V52CvStatus = z.infer<typeof V52CvStatusSchema>
export type V52MinorFix = z.infer<typeof V52MinorFixSchema>
export type V52EntryAssessment = z.infer<typeof V52EntryAssessmentSchema>
export type GlobalCvAnalysisV52 = z.infer<typeof GlobalCvAnalysisV52Schema>

export function isV52AnalysisResult(result: unknown): result is GlobalCvAnalysisV52 {
  return Boolean(result && typeof result === 'object' && (result as { version?: unknown }).version === 'v5.2')
}
