import OpenAI from 'openai'

import { supportsDirectPdfModel } from './models'
import type { AIAdapter, AIRequest } from './types'

interface GatewayErrorLike {
  status?: number
  message?: string
  code?: string | number
}

interface MessageWithReasoning {
  content?: string | null
  reasoning_content?: string | null
}

const DEFAULT_SUMOPOD_BASE_URL = 'https://ai.sumopod.com/v1'
const DEFAULT_TIMEOUT_MS = 600_000
const MIN_TIMEOUT_MS = 30_000
const MAX_TIMEOUT_MS = 900_000

export function getAITimeoutMs(
  value = process.env.AI_TIMEOUT_MS ?? process.env.SUMOPOD_TIMEOUT_MS,
): number {
  const normalized = value?.trim()
  if (!normalized) return DEFAULT_TIMEOUT_MS

  if (!/^\d+$/.test(normalized)) {
    throw new Error('AI_TIMEOUT_MS / SUMOPOD_TIMEOUT_MS harus berupa bilangan bulat dalam milidetik.')
  }

  const timeoutMs = Number(normalized)
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < MIN_TIMEOUT_MS || timeoutMs > MAX_TIMEOUT_MS) {
    throw new Error(`AI_TIMEOUT_MS harus berada di antara ${MIN_TIMEOUT_MS} dan ${MAX_TIMEOUT_MS} milidetik.`)
  }

  return timeoutMs
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function isRetryableError(error: GatewayErrorLike): boolean {
  if (!error.status) return false
  return error.status === 408 || error.status === 409 || error.status === 429 || error.status >= 500
}

export class OpenAICompatibleAdapter implements AIAdapter {
  readonly supportsPdfInput = true
  readonly supportsImageInput = true

  private readonly client: OpenAI
  private readonly gatewayLabel: string

  constructor(options?: { baseURL?: string; apiKey?: string; label?: string }) {
    const baseURL =
      options?.baseURL?.trim() ||
      process.env.AI_BASE_URL?.trim() ||
      process.env.SUMOPOD_BASE_URL?.trim() ||
      DEFAULT_SUMOPOD_BASE_URL

    const apiKey =
      options?.apiKey?.trim() ||
      process.env.AI_API_KEY?.trim() ||
      process.env.SUMOPOD_API_KEY?.trim()

    if (!apiKey) {
      throw new Error('AI_API_KEY atau SUMOPOD_API_KEY belum dikonfigurasi pada environment server.')
    }

    this.gatewayLabel = options?.label || (baseURL.includes('sumopod') ? 'SumoPod' : 'AI Gateway')
    this.client = new OpenAI({
      apiKey,
      baseURL,
      timeout: getAITimeoutMs(),
      maxRetries: 0,
    })
  }

  supportsPdfInputForModel(model?: string): boolean {
    const resolvedModel = model?.trim() || process.env.AI_MODEL?.trim()
    return Boolean(resolvedModel && supportsDirectPdfModel(resolvedModel))
  }

  async analyze(request: AIRequest): Promise<string> {
    const model = request.model?.trim() || process.env.AI_MODEL?.trim()
    if (!model) {
      throw new Error('AI_MODEL belum dikonfigurasi pada environment server.')
    }

    if (request.pdfBuffer && !supportsDirectPdfModel(model)) {
      throw new Error(`Model ${model} belum diizinkan untuk menerima PDF langsung melalui ${this.gatewayLabel}.`)
    }

    const maxAttempts = 3
    let lastError: unknown

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const responseFormat =
          request.responseMode === 'text'
            ? undefined
            : request.jsonSchema && request.responseMode !== 'json_object'
              ? {
                  type: 'json_schema' as const,
                  json_schema: {
                    name: request.schemaName || 'langkah_karier_response',
                    strict: true,
                    schema: request.jsonSchema,
                  },
                }
              : { type: 'json_object' as const }

        const userContent = request.pdfBuffer
          ? [
              {
                type: 'file',
                file: {
                  filename: 'cv.pdf',
                  file_data: `data:application/pdf;base64,${request.pdfBuffer.toString('base64')}`,
                },
              },
              { type: 'text', text: request.userPrompt },
            ]
          : request.imageDataUrls?.length
            ? [
                ...request.imageDataUrls.map((url) => ({
                  type: 'image_url',
                  image_url: { url },
                })),
                { type: 'text', text: request.userPrompt },
              ]
            : request.userPrompt

        const messages = [
          { role: 'system', content: request.systemPrompt },
          { role: 'user', content: userContent },
        ] as unknown as OpenAI.Chat.Completions.ChatCompletionMessageParam[]

        const inputMode = request.pdfBuffer
          ? 'pdf'
          : request.imageDataUrls?.length
            ? 'images'
            : 'text'

        console.info(`[ai.client] Starting request (${attempt}/${maxAttempts}) gateway=${this.gatewayLabel} model=${model} input=${inputMode}`)

        const startedAt = Date.now()
        const completion = await this.client.chat.completions.create({
          model,
          messages,
          temperature: 0,
          max_tokens: request.maxCompletionTokens ?? 8192,
          ...(request.reasoningEffort ? { reasoning_effort: request.reasoningEffort } : {}),
          ...(responseFormat ? { response_format: responseFormat } : {}),
        } as OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming)

        const elapsedMs = Date.now() - startedAt
        const choice = completion.choices[0]
        const message = choice?.message as MessageWithReasoning | undefined
        const content = message?.content ?? null
        const reasoningContent = message?.reasoning_content ?? null

        console.info('[ai.client] Response metadata:', {
          gateway: this.gatewayLabel,
          model,
          inputMode,
          finishReason: choice?.finish_reason ?? null,
          promptTokens: completion.usage?.prompt_tokens ?? null,
          completionTokens: completion.usage?.completion_tokens ?? null,
          totalTokens: completion.usage?.total_tokens ?? null,
          contentLength: content?.length ?? 0,
          reasoningLength: reasoningContent?.length ?? 0,
          elapsedMs,
        })

        if (choice?.finish_reason === 'length') {
          throw new Error(`Respons ${this.gatewayLabel} terpotong karena batas token. Naikkan batas token sebelum mencoba lagi.`)
        }

        if (!content) {
          throw new Error(`${this.gatewayLabel} mengembalikan respons kosong.`)
        }

        return content
      } catch (error) {
        lastError = error
        const gwError = error as GatewayErrorLike

        console.error(`[ai.client] Request error (${attempt}/${maxAttempts}):`, {
          gateway: this.gatewayLabel,
          status: gwError.status,
          code: gwError.code,
          message: getErrorMessage(error),
        })

        if (attempt < maxAttempts && isRetryableError(gwError)) {
          const jitterMs = Math.floor(Math.random() * 400)
          await sleep(attempt * 1500 + jitterMs)
          continue
        }

        if (gwError.status === 401 || gwError.status === 403) {
          throw new Error(`${this.gatewayLabel} API key tidak valid atau tidak memiliki akses.`)
        }
        if (gwError.status === 402) {
          throw new Error(`Saldo atau budget ${this.gatewayLabel} tidak mencukupi.`)
        }
        if (gwError.status === 429) {
          throw new Error(`${this.gatewayLabel} sedang membatasi jumlah request. Silakan coba lagi beberapa saat.`)
        }
        if (gwError.status && gwError.status >= 500) {
          throw new Error(`${this.gatewayLabel} sedang mengalami gangguan sementara.`)
        }

        throw new Error(`${this.gatewayLabel} belum dapat menyelesaikan request: ${getErrorMessage(error)}`)
      }
    }

    throw new Error(`${this.gatewayLabel} gagal menyelesaikan request: ${getErrorMessage(lastError)}`)
  }
}

export function getAIClient(providerOverride?: string): AIAdapter {
  const provider = providerOverride?.trim().toLowerCase()
  if (provider && provider !== 'sumopod' && provider !== 'openai-compatible') {
    console.warn(`[ai.client] Provider override "${provider}" diarahkan ke OpenAICompatibleAdapter (AI_BASE_URL / SUMOPOD_BASE_URL).`)
  }
  return new OpenAICompatibleAdapter()
}
