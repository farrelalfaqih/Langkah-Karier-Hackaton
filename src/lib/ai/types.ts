export type AITaskName = 'cv_reader' | 'cv_analysis' | 'resume_builder'

export interface AIRequest {
  systemPrompt: string
  userPrompt: string
  pdfBuffer?: Buffer
  imageDataUrls?: string[]
  jsonSchema?: Record<string, unknown>
  schemaName?: string
  maxCompletionTokens?: number
  model?: string
  responseMode?: 'json_schema' | 'json_object' | 'text'
  reasoningEffort?: 'low' | 'medium' | 'high' | 'xhigh' | 'max'
}

export interface AIAdapter {
  readonly supportsPdfInput: boolean
  readonly supportsImageInput?: boolean
  supportsPdfInputForModel?(model?: string): boolean
  analyze(request: AIRequest): Promise<string>
}
