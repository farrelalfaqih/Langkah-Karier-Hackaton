import { readFile, unlink } from 'fs/promises'

import { and, eq } from 'drizzle-orm'

import type { db as appDb } from '@/db'
import { analyses } from '@/db/schema/analyses'
import { analysisCreditUsages } from '@/db/schema/wallet'
import { safeRecordActivity } from '@/features/todos/services/todo.service'
import { CV_TEXT_MAX_CHARS } from '../lib/cv-storage'
import {
  JSON_REPAIR_SYSTEM_PROMPT,
  CV_READER_REPAIR_SYSTEM_PROMPT,
  CV_READER_SYSTEM_PROMPT,
  buildRepairPrompt,
  buildCVReaderPrompt,
  buildCVReaderRepairPrompt,
} from '../prompts'
import {
  getAIClient as getAIAdapter,
  optionalModel,
  optionalProvider,
  type AIAdapter,
} from '@/lib/ai'
import { getCvAnalysisTokenLimits } from '../lib/token-limits'
import { inspectReaderSource, reconcileSummarizedSectionContent } from '../lib/cv-reader-source'
import {
  inspectCvReaderOutput,
  inspectStructuredCvReaderOutput,
} from '../lib/cv-reader-quality'
import { readV4ReaderWarnings } from '../lib/reader-helpers'
import { parseJsonLoose } from '../lib/v5-2/normalize'
import { runV52AssessmentStage } from './analysis-v5-2.service'
import {
  CvReaderOutputJsonSchema,
  CvReaderOutputSchema,
  cvReaderOutputToText,
  type CvReaderOutput,
} from '../schemas/cv-reader.schema'
import type { ZodType } from 'zod'
import {
  DatabaseError,
  AIError,
  ValidationError,
} from '../utils/errors'
import {
  shouldRetainCvAfterAnalysis,
} from '@/features/payment/lib/config'
import {
  extractCVText,
  renderSelectedCVPages,
  shouldUseVision,
} from './extraction.service'

/**
 * Reader = ekstraksi mekanis PDF→teks, dijalankan di AWAL setiap analisis:
 * reasoning rendah menjaga latensi (optimasi "Reduce CV reader latency").
 */
const CV_READER_REASONING_EFFORT = 'low' as const

export type AnalysisDbClient = typeof appDb

export interface ProcessAnalysisDeps {
  client?: AnalysisDbClient
  extractionAdapter?: AIAdapter
  analysisAdapter?: AIAdapter
  extractPdfText?: typeof extractCVText
  completeCredit?: (analysisId: string) => Promise<void>
  releaseCredit?: (analysisId: string) => Promise<void>
  now?: () => Date
}

async function getDb(client?: AnalysisDbClient): Promise<AnalysisDbClient> {
  if (client) return client
  const mod = await import('@/db')
  return mod.db
}

async function completeCredit(
  analysisId: string,
  override?: (id: string) => Promise<void>,
): Promise<void> {
  if (override) {
    await override(analysisId)
    return
  }
  const { completeCreditAnalysis } = await import('@/features/wallet/services/wallet.service')
  await completeCreditAnalysis(analysisId)
}

async function releaseCredit(
  analysisId: string,
  override?: (id: string) => Promise<void>,
): Promise<void> {
  if (override) {
    await override(analysisId)
    return
  }
  const { releaseCreditAnalysis } = await import('@/features/wallet/services/wallet.service')
  await releaseCreditAnalysis(analysisId)
}

function validationIssues(error: {
  issues: Array<{
    path: PropertyKey[]
    message: string
  }>
}): string {
  return error.issues
    .slice(0, 20)
    .map(
      (issue) =>
        `${issue.path.join('.') || 'root'}: ${issue.message}`,
    )
    .join('\n')
}

function normalizeRawCvReaderJson(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw
  const record = { ...(raw as Record<string, unknown>) }

  if (Array.isArray(record.sections)) {
    const sections = record.sections.map(item =>
      item && typeof item === 'object' && !Array.isArray(item)
        ? { ...(item as Record<string, unknown>) }
        : item,
    )
    const needsSectionRenumber = sections.some(
      (sec, idx) =>
        sec && typeof sec === 'object' && !Array.isArray(sec) &&
        (typeof (sec as Record<string, unknown>).order !== 'number' ||
          ((sec as Record<string, unknown>).order as number) < 1 ||
          sections.findIndex(
            other => other && typeof other === 'object' && !Array.isArray(other) &&
              (other as Record<string, unknown>).order === (sec as Record<string, unknown>).order,
          ) !== idx),
    )

    for (let sIdx = 0; sIdx < sections.length; sIdx += 1) {
      const sec = sections[sIdx]
      if (!sec || typeof sec !== 'object' || Array.isArray(sec)) continue
      const secObj = sec as Record<string, unknown>
      if (needsSectionRenumber) secObj.order = sIdx + 1

      if (Array.isArray(secObj.entries)) {
        const entries = secObj.entries.map(item =>
          item && typeof item === 'object' && !Array.isArray(item)
            ? { ...(item as Record<string, unknown>) }
            : item,
        )
        const needsEntryRenumber = entries.some(
          (ent, idx) =>
            ent && typeof ent === 'object' && !Array.isArray(ent) &&
            (typeof (ent as Record<string, unknown>).order !== 'number' ||
              ((ent as Record<string, unknown>).order as number) < 1 ||
              entries.findIndex(
                other => other && typeof other === 'object' && !Array.isArray(other) &&
                  (other as Record<string, unknown>).order === (ent as Record<string, unknown>).order,
              ) !== idx),
        )
        for (let eIdx = 0; eIdx < entries.length; eIdx += 1) {
          const ent = entries[eIdx]
          if (!ent || typeof ent !== 'object' || Array.isArray(ent)) continue
          const entObj = ent as Record<string, unknown>
          if (needsEntryRenumber) entObj.order = eIdx + 1
          if (
            typeof entObj.content === 'string' &&
            entObj.content.trim().length === 0 &&
            typeof entObj.label === 'string' &&
            entObj.label.trim().length > 0
          ) {
            entObj.content = entObj.label.trim()
          }
        }
        secObj.entries = entries
        if (
          (typeof secObj.content !== 'string' || secObj.content.trim().length === 0) &&
          entries.length > 0
        ) {
          secObj.content = entries
            .map(item => {
              const obj = item && typeof item === 'object' ? (item as Record<string, unknown>) : {}
              return [obj.label, obj.organization, obj.dateRange, obj.content]
                .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
                .join('\n')
            })
            .filter(Boolean)
            .join('\n\n')
        }
      }
    }
    record.sections = sections
  }

  if (Array.isArray(record.warnings)) {
    record.warnings = record.warnings.map(w => {
      if (!w || typeof w !== 'object' || Array.isArray(w)) return w
      const wObj = { ...(w as Record<string, unknown>) }
      if (typeof wObj.sectionOrder === 'number' && wObj.sectionOrder < 1) {
        wObj.sectionOrder = 1
      }
      return wObj
    })
  }

  return record
}

function parseCvReaderOutput(
  rawOutput: string,
): {
  data: CvReaderOutput | null
  issues: string[]
} {
  const parsedJson = parseJsonLoose(rawOutput)

  if (!parsedJson || typeof parsedJson !== 'object' || Array.isArray(parsedJson)) {
    return {
      data: null,
      issues: [
        'reader_json_parse_failed',
      ],
    }
  }

  const validation =
    CvReaderOutputSchema.safeParse(
      normalizeRawCvReaderJson(parsedJson),
    )

  if (!validation.success) {
    return {
      data: null,
      issues: [
        'reader_schema_invalid',
        validationIssues(
          validation.error,
        ),
      ],
    }
  }

  return {
    data: validation.data,
    issues: [],
  }
}

async function parseWithSingleRepair<T>(input: {
  adapter: AIAdapter
  rawJson: string
  schema: ZodType<T>
  jsonSchema: Record<string, unknown>
  schemaName: string
  stage: 'evidence' | 'assessment'
  repairAvailable: boolean
  maxCompletionTokens: number
}): Promise<{
  data: T
  repairUsed: boolean
}> {
  let parsedJson: unknown

  try {
    parsedJson = JSON.parse(input.rawJson)
  } catch {
    console.warn(
      `[analysis.service] Respons ${input.stage} awal tidak dapat diparse sebagai JSON.`,
    )
    parsedJson = null
  }

  const firstValidation =
    input.schema.safeParse(parsedJson)

  if (firstValidation.success) {
    return {
      data: firstValidation.data,
      repairUsed: false,
    }
  }

  console.warn(
    `[analysis.service] Validasi ${input.stage} sebelum repair gagal:\n${validationIssues(firstValidation.error)}`,
  )

  if (!input.repairAvailable) {
    throw new AIError(
      `Hasil tahap ${input.stage} tidak valid dan jatah perbaikan otomatis sudah digunakan.`,
      firstValidation.error,
    )
  }

  const repairIssues =
    validationIssues(
      firstValidation.error,
    )

  const repaired =
    await input.adapter.analyze({
      systemPrompt: JSON_REPAIR_SYSTEM_PROMPT,

      userPrompt: buildRepairPrompt(
        input.rawJson,
        repairIssues,
      ),

      jsonSchema:
        input.jsonSchema,

      schemaName:
        `${input.schemaName}_repair`,

      maxCompletionTokens:
        input.maxCompletionTokens,

      model: optionalModel('AI_EXTRACTION_MODEL'),

      responseMode: 'json_schema',
    })

  let repairedJson: unknown

  try {
    repairedJson = JSON.parse(repaired)
  } catch {
    console.warn(
      `[analysis.service] Respons repair ${input.stage} tidak dapat diparse sebagai JSON.`,
    )

    throw new AIError(
      `Perbaikan JSON tahap ${input.stage} tetap tidak valid.`,
    )
  }

  const finalValidation =
    input.schema.safeParse(
      repairedJson,
    )

  if (!finalValidation.success) {
    console.warn(
      `[analysis.service] Validasi ${input.stage} setelah repair gagal:\n${validationIssues(finalValidation.error)}`,
    )

    throw new AIError(
      `Perbaikan tahap ${input.stage} tidak memenuhi kontrak hasil.`,
      finalValidation.error,
    )
  }

  return {
    data: finalValidation.data,
    repairUsed: true,
  }
}

function readParsedCvCheckpoint(
  value: unknown,
): string | null {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value)
  ) {
    return null
  }

  const record =
    value as Record<string, unknown>

  if (
    record.version === 3 &&
    record.stage === 'cv_parsed'
  ) {
    const readerOutput =
      CvReaderOutputSchema.safeParse(
        record.readerOutput,
      )

    if (!readerOutput.success) {
      return null
    }

    if (
      inspectStructuredCvReaderOutput(
        '',
        readerOutput.data,
      ).length > 0
    ) {
      return null
    }

    return cvReaderOutputToText(
      readerOutput.data,
    )
  }

  if (
    record.version !== 2 ||
    record.stage !== 'cv_parsed' ||
    typeof record.parsedCvText !==
      'string'
  ) {
    return null
  }

  const parsedCvText =
    record.parsedCvText.trim()

  if (parsedCvText.length < 100) {
    return null
  }

  if (
    inspectCvReaderOutput(
      '',
      parsedCvText,
    ).length > 0
  ) {
    return null
  }

  return parsedCvText
}

export async function processStoredAnalysis(
  analysisId: string,
  deps?: ProcessAnalysisDeps,
): Promise<void> {
  const database = await getDb(deps?.client)
  const getNow = deps?.now ?? (() => new Date())

  const [analysis] = await database
    .select()
    .from(analyses)
    .where(
      eq(
        analyses.id,
        analysisId,
      ),
    )
    .limit(1)

  if (!analysis) {
    throw new DatabaseError(
      'Permintaan analisis tidak ditemukan.',
    )
  }

  if (
    !['queued', 'failed'].includes(
      analysis.status,
    )
  ) {
    throw new ValidationError(
      'Analisis belum siap diproses atau sudah selesai.',
    )
  }

  if (analysis.accessMethod === 'paid') {
    throw new ValidationError(
      'Alur pembayaran manual sudah dinonaktifkan. Gunakan Kredit.',
    )
  } else if (
    analysis.accessMethod ===
      'share' &&
    analysis.shareStatus !==
      'approved'
  ) {
    throw new ValidationError(
      'Bukti share Instagram belum disetujui admin.',
    )
  } else if (analysis.accessMethod === 'credit') {
    const [usage] = await database
      .select({ status: analysisCreditUsages.status })
      .from(analysisCreditUsages)
      .where(and(
        eq(analysisCreditUsages.analysisId, analysisId),
        eq(analysisCreditUsages.status, 'reserved'),
      ))
      .limit(1)

    if (!usage) {
      throw new ValidationError('Reservasi Kredit untuk proses ini tidak aktif.')
    }
  }

  await database
    .update(analyses)
    .set({
      status: 'processing',
      errorMessage: null,
      updatedAt: getNow(),
    })
    .where(
      eq(
        analyses.id,
        analysisId,
      ),
    )

  try {
    const tokenLimits = getCvAnalysisTokenLimits()

    let parsedCvText =
      readParsedCvCheckpoint(
        analysis.pipelineState,
      )

    let readerWarnings: string[] = []
    let readerSections: unknown = undefined
    let nativeSourceText: string | undefined
    let visualUsed = false

    if (parsedCvText) {
      readerWarnings = readV4ReaderWarnings(analysis.pipelineState)
      readerSections = analysis.pipelineState
      const checkpoint = analysis.pipelineState as { nativeText?: unknown; visualUsed?: unknown } | null
      visualUsed = checkpoint?.visualUsed === true
      if (typeof checkpoint?.nativeText === 'string' && !visualUsed) {
        nativeSourceText = checkpoint.nativeText
      }
      console.info(
        `[analysis.service] Reusing parsed CV checkpoint for ${analysisId}.`,
      )
    } else {
      const extractionAdapter =
        deps?.extractionAdapter ??
        getAIAdapter(
          optionalProvider(
            'AI_EXTRACTION_PROVIDER',
          ),
        )

      if (!analysis.cvStoragePath) {
        throw new ValidationError(
          'File CV untuk analisis ini tidak tersedia.',
        )
      }

      const buffer =
        await readFile(
          analysis.cvStoragePath,
        )

      if (buffer.length === 0) {
        throw new ValidationError(
          'File CV kosong dan tidak dapat dianalisis.',
        )
      }

      console.info(
        `[analysis.service] Parsing CV PDF for ${analysisId}.`,
      )

      const localExtraction = await (deps?.extractPdfText ?? extractCVText)(buffer)
      if (localExtraction.pageCount < 1 || localExtraction.pageCount > 10) {
        throw new AIError('CV harus memiliki 1–10 halaman agar seluruh isinya dapat diperiksa.')
      }
      const lowTextPages = localExtraction.pages
        .filter(page => shouldUseVision(page.text))
        .map(page => page.pageNumber)
      const requiresVision = shouldUseVision(localExtraction.text) || lowTextPages.length > 0
      const extractionModel =
        optionalModel(
          'AI_EXTRACTION_MODEL',
        )
      const supportsPdfForModel =
        extractionAdapter.supportsPdfInput &&
        (extractionAdapter
          .supportsPdfInputForModel?.(
            extractionModel,
          ) ?? true)
      let imageDataUrls: string[] | undefined
      let pdfBuffer: Buffer | undefined
      let visualPageNumbers: number[] | undefined

      if (requiresVision) {
        if (extractionAdapter.supportsImageInput) {
          visualPageNumbers = lowTextPages.length > 0
            ? lowTextPages
            : localExtraction.pages.map(page => page.pageNumber)
          imageDataUrls = await renderSelectedCVPages(
            buffer,
            visualPageNumbers,
          )
        } else if (supportsPdfForModel) {
          pdfBuffer = buffer
        } else {
          throw new AIError('Sebagian CV tidak terbaca oleh PDF reader dan provider belum mendukung pembacaan gambar.')
        }
      }

      const visualInputAttached = Boolean(
        pdfBuffer ||
          imageDataUrls?.length,
      )

      /**
       * Satu percobaan baca penuh: baca → validasi kualitas → 1× repair.
       * FASE-2C (keputusan 2026-11-01): pembaca dipanggil MAKSIMAL 2 KALI
       * secara independen sebelum menyerah — kasus nyata a4de6e99: baca+re
       * pair percobaan pertama gagal gerbang kualitas, percobaan penuh
       * kedua lolos setelah repair. Retry penuh menaikkan peluang tanpa
       * melonggarkan gerbang anti-halusinasi.
       */
      const readCvOnce = async (attempt: number): Promise<{
        output: CvReaderOutput | null
        issues: string[]
        repaired: boolean
      }> => {
        const parsedRaw =
          await extractionAdapter.analyze({
            systemPrompt:
              CV_READER_SYSTEM_PROMPT,

            userPrompt:
              buildCVReaderPrompt({
                extractedText:
                  localExtraction.text ||
                  undefined,
                visualInputAttached,
                visualPageNumbers,
              }),

            pdfBuffer,
            imageDataUrls,

            maxCompletionTokens:
              tokenLimits.reading,

            model:
              extractionModel,

            reasoningEffort:
              CV_READER_REASONING_EFFORT,

            jsonSchema:
              CvReaderOutputJsonSchema,

            schemaName:
              attempt === 1
                ? 'cv_reader_v3'
                : 'cv_reader_v3_retry',

            responseMode:
              'json_object',
          })

        const firstReaderResult =
          parseCvReaderOutput(
            parsedRaw.trim(),
          )

        let output = firstReaderResult.data
          ? (requiresVision ? firstReaderResult.data : reconcileSummarizedSectionContent(localExtraction.text, firstReaderResult.data))
          : null

        let issues = [
          ...firstReaderResult.issues,
          ...(output
            ? inspectStructuredCvReaderOutput(
                localExtraction.text,
                output,
              )
            : []),
          ...(output && !requiresVision
            ? inspectReaderSource(localExtraction.text, output)
            : []),
        ]

        if (issues.length === 0) {
          return { output, issues, repaired: false }
        }

        console.warn(
          '[analysis.service] CV reader quality validation failed:',
          {
            attempt,
            issueCodes:
              issues,
            visualInputAttached,
          },
        )

        const repairedRaw =
          await extractionAdapter.analyze({
            systemPrompt:
              CV_READER_REPAIR_SYSTEM_PROMPT,

            userPrompt:
              buildCVReaderRepairPrompt({
                extractedText:
                  localExtraction.text ||
                  undefined,
                previousOutput:
                  parsedRaw.trim(),
                issues:
                  issues,
                visualInputAttached,
                visualPageNumbers,
              }),

            pdfBuffer,
            imageDataUrls,

            maxCompletionTokens:
              tokenLimits.reading,

            model:
              extractionModel,

            reasoningEffort:
              CV_READER_REASONING_EFFORT,

            jsonSchema:
              CvReaderOutputJsonSchema,

            schemaName:
              'cv_reader_v3_repair',

            responseMode:
              'json_object',
          })

        const repairedReaderResult =
          parseCvReaderOutput(
            repairedRaw.trim(),
          )

        output = repairedReaderResult.data
          ? (requiresVision ? repairedReaderResult.data : reconcileSummarizedSectionContent(localExtraction.text, repairedReaderResult.data))
          : null

        issues = [
          ...repairedReaderResult.issues,
          ...(output
            ? inspectStructuredCvReaderOutput(
                localExtraction.text,
                output,
              )
            : []),
          ...(output && !requiresVision
            ? inspectReaderSource(localExtraction.text, output)
            : []),
        ]

        return { output, issues, repaired: true }
      }

      let readerOutput: CvReaderOutput | null = null
      let readerIssues: string[] = []
      let readerRepaired = false
      const READER_FULL_ATTEMPTS = 2

      for (
        let attempt = 1;
        attempt <= READER_FULL_ATTEMPTS;
        attempt += 1
      ) {
        const attemptResult = await readCvOnce(attempt)
        readerOutput = attemptResult.output
        readerIssues = attemptResult.issues
        readerRepaired = attemptResult.repaired
        if (readerIssues.length === 0) break
        if (attempt < READER_FULL_ATTEMPTS) {
          console.warn(
            '[analysis.service] Percobaan baca penuh kedua dijalankan (auto-retry reader).',
            {
              attempt,
              issueCodes: readerIssues,
            },
          )
        }
      }

      if (readerIssues.length > 0) {
        console.warn(
          '[analysis.service] CV reader quality validation failed after repair:',
          {
            issueCodes:
              readerIssues,
            visualInputAttached,
          },
        )

        throw new AIError(
          'Pembacaan struktur CV belum konsisten setelah dua kali percobaan baca dan perbaikan. Dokumen tidak diteruskan ke penilaian agar skor yang keliru tidak disimpan.',
        )
      }

      if (!readerOutput) {
        throw new AIError(
          'Pembacaan struktur CV tidak menghasilkan data yang dapat dianalisis.',
        )
      }

      if (readerRepaired) {
        console.info(
          `[analysis.service] CV reader structure repaired for ${analysisId}.`,
        )
      }

      readerWarnings = readerOutput.warnings.map(warning => warning.code)
      visualUsed = requiresVision
      nativeSourceText = requiresVision ? undefined : localExtraction.text
      readerSections = {
        version: 3,
        stage: 'cv_parsed',
        readerOutput,
        savedAt: new Date().toISOString(),
      }

      parsedCvText =
        cvReaderOutputToText(
          readerOutput,
        )

      if (
        parsedCvText.length < 100
      ) {
        throw new AIError(
          'Hasil pembacaan PDF terlalu pendek untuk dianalisis.',
        )
      }

      await database
        .update(analyses)
        .set({
          pipelineState: {
            version: 3,
            stage:
              'cv_parsed',
            readerOutput,
            parsedCvText,
            nativeText: nativeSourceText,
            visualUsed: requiresVision,
            savedAt:
              getNow().toISOString(),
          },
          updatedAt:
            getNow(),
        })
        .where(
          eq(
            analyses.id,
            analysisId,
          ),
        )

      console.info(
        `[analysis.service] Parsed CV checkpoint saved for ${analysisId}.`,
      )
    }

    try {
      const analysisAdapter =
        deps?.analysisAdapter ??
        getAIAdapter(
          optionalProvider(
            'AI_ANALYSIS_PROVIDER',
          ),
        )

      const stage = await runV52AssessmentStage({
        adapter: analysisAdapter,
        parsedCvText,
        nativeSourceText,
        visualUsed,
        readerWarnings,
        readerSections,
        targetRole: analysis.targetRole,
        careerLevel: analysis.careerLevel,
        jobDescription: analysis.jobDescription ?? null,
        maxCompletionTokens: tokenLimits.assessment,
        model: optionalModel('AI_ANALYSIS_MODEL'),
      })

      const completedAt = getNow()
      const [completedAnalysis] = await database
        .update(analyses)
        .set({
          status: 'completed',
          candidateName: stage.candidateName,
          result: stage.result,
          cvText: parsedCvText.slice(0, CV_TEXT_MAX_CHARS),
          completedAt,
          pipelineState: null,
          errorMessage: null,
          updatedAt: completedAt,
        })
        .where(and(
          eq(analyses.id, analysisId),
          eq(analyses.status, 'processing'),
        ))
        .returning({ id: analyses.id, userId: analyses.userId })

      if (!completedAnalysis) {
        throw new AIError('[AI_TIMEOUT] Proses analisis sudah dipulihkan karena melewati batas waktu. Hasil respons lama diabaikan.')
      }

      if (analysis.accessMethod === 'credit') {
        await completeCredit(analysisId, deps?.completeCredit)
      }
      await safeRecordActivity(completedAnalysis.userId, 'analysis', completedAt, database, { sourceId: completedAnalysis.id })
    } catch (error) {
      if (
        error instanceof AIError
      ) {
        throw error
      }

      throw new AIError(
        error instanceof Error
          ? error.message
          : 'AI provider tidak tersedia',
        error,
      )
    }

    if (
      !shouldRetainCvAfterAnalysis() &&
      analysis.cvStoragePath
    ) {
      try {
        await unlink(
          analysis.cvStoragePath,
        )
      } catch (error) {
        console.warn(
          `[analysis.service] Failed to remove retained CV ${analysis.cvStoragePath}`,
          error,
        )
      }

      await database
        .update(analyses)
        .set({
          cvStoragePath: null,
          updatedAt: getNow(),
        })
        .where(
          eq(
            analyses.id,
            analysisId,
          ),
        )
    }
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Analisis CV belum berhasil. Silakan coba kembali.'

    await database
      .update(analyses)
      .set({
        status: 'failed',
        errorMessage: message,
        updatedAt: getNow(),
      })
      .where(
        eq(
          analyses.id,
          analysisId,
        ),
      )

    if (analysis.accessMethod === 'credit') {
      try {
        await releaseCredit(analysisId, deps?.releaseCredit)
      } catch (releaseError) {
        console.error(
          `[analysis.service] Automatic credit release failed for ${analysisId}:`,
          releaseError,
        )
      }
    }

    throw error
  }
}
