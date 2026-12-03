'use client'

import * as React from 'react'
import katex from 'katex'

function renderMath(source: string, displayMode: boolean, original: string) {
  if (source.length > 2_000) return <code className="break-all text-amber-700">{original}</code>
  try {
    const html = katex.renderToString(source.trim(), {
      displayMode,
      throwOnError: true,
      trust: false,
      strict: 'ignore',
      maxExpand: 100,
      maxSize: 4,
      output: 'htmlAndMathml',
    })
    return <span dangerouslySetInnerHTML={{ __html: html }} />
  } catch {
    return <code className="break-all text-amber-700">{original}</code>
  }
}

function renderFormatting(text: string): React.ReactNode[] {
  const parts = text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g)
  return parts.map((part, index) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code
          key={index}
          className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[0.88em] text-slate-800"
        >
          {part.slice(1, -1)}
        </code>
      )
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return (
        <strong key={index} className="font-bold text-inherit" style={{ fontWeight: 700 }}>
          {part.slice(2, -2)}
        </strong>
      )
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length >= 2) {
      return (
        <strong key={index} className="font-bold text-inherit" style={{ fontWeight: 700 }}>
          {part.slice(1, -1)}
        </strong>
      )
    }
    return part
  })
}

export function renderLearningInline(text: string): React.ReactNode {
  const parts = text.split(/(\\\([^\r\n]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|(?<!\$)\$(?!\$)[^\r\n$]+?(?<!\$)\$(?!\$))/g)
  return parts.map((part, index) => {
    if (part.startsWith('\\(') && part.endsWith('\\)')) {
      return (
        <span key={index} className="inline-block max-w-full align-middle">
          {renderMath(part.slice(2, -2), false, part)}
        </span>
      )
    }
    if (
      (part.startsWith('\\[') && part.endsWith('\\]') && part.length >= 4) ||
      (part.startsWith('$$') && part.endsWith('$$') && part.length >= 4)
    ) {
      return (
        <span key={index} className="inline-block max-w-full align-middle">
          {renderMath(part.slice(2, -2), false, part)}
        </span>
      )
    }
    if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
      return (
        <span key={index} className="inline-block max-w-full align-middle">
          {renderMath(part.slice(1, -1), false, part)}
        </span>
      )
    }
    return <React.Fragment key={index}>{renderFormatting(part)}</React.Fragment>
  })
}

type ContentBlock =
  | { type: 'numbered'; items: string[]; start: number }
  | { type: 'bullet'; items: string[] }
  | { type: 'text'; lines: string[] }

function parseTextLinesToBlocks(lines: string[]): ContentBlock[] {
  const blocks: ContentBlock[] = []
  let current: ContentBlock | null = null

  for (const rawLine of lines) {
    const line = rawLine
    if (line.trim() === '') {
      if (current) {
        blocks.push(current)
        current = null
      }
      continue
    }

    const numMatch = /^\s*(\d+)[\.\)]\s+(.+)$/.exec(line)
    if (numMatch) {
      const num = parseInt(numMatch[1], 10)
      const content = numMatch[2]
      if (current?.type === 'numbered') {
        current.items.push(content)
      } else {
        if (current) blocks.push(current)
        current = {
          type: 'numbered',
          items: [content],
          start: Number.isFinite(num) ? num : 1,
        }
      }
      continue
    }

    const bulletMatch = /^\s*[-•*]\s+(.+)$/.exec(line)
    if (bulletMatch) {
      const content = bulletMatch[1]
      if (current?.type === 'bullet') {
        current.items.push(content)
      } else {
        if (current) blocks.push(current)
        current = { type: 'bullet', items: [content] }
      }
      continue
    }

    if (current?.type === 'text') {
      current.lines.push(line)
    } else {
      if (current) blocks.push(current)
      current = { type: 'text', lines: [line] }
    }
  }

  if (current) blocks.push(current)
  return blocks
}

interface LearningFormattedTextProps {
  text: string
  inlineOnly?: boolean
  className?: string
}

export function LearningFormattedText({
  text,
  inlineOnly = false,
  className,
}: LearningFormattedTextProps) {
  if (!text || typeof text !== 'string') return null

  if (inlineOnly) {
    return <span className={className}>{renderLearningInline(text)}</span>
  }

  const displaySegments = text.split(/(\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$)/g)

  return (
    <div className={`space-y-3 leading-relaxed ${className ?? ''}`}>
      {displaySegments.map((segment, segIdx) => {
        const trimmed = segment.trim()
        if (
          (trimmed.startsWith('\\[') && trimmed.endsWith('\\]') && trimmed.length >= 4) ||
          (trimmed.startsWith('$$') && trimmed.endsWith('$$') && trimmed.length >= 4)
        ) {
          const math = trimmed.slice(2, -2)
          return (
            <div key={segIdx} className="my-3.5 overflow-x-auto py-1 text-center">
              {renderMath(math, true, segment)}
            </div>
          )
        }

        const lines = segment.split(/\r?\n/)
        const blocks = parseTextLinesToBlocks(lines)

        return (
          <React.Fragment key={segIdx}>
            {blocks.map((block, blockIdx) => {
              if (block.type === 'numbered') {
                return (
                  <ol
                    key={blockIdx}
                    start={block.start}
                    className="my-3 list-decimal space-y-1.5 pl-6 marker:font-semibold marker:text-[color:var(--hx-3d5374)]"
                    style={{ listStyleType: 'decimal' }}
                  >
                    {block.items.map((item, itemIdx) => (
                      <li key={itemIdx} className="leading-relaxed list-item">
                        {renderLearningInline(item)}
                      </li>
                    ))}
                  </ol>
                )
              }
              if (block.type === 'bullet') {
                return (
                  <ul
                    key={blockIdx}
                    className="my-3 list-disc space-y-1.5 pl-6 marker:text-[color:var(--hx-3d5374)]"
                    style={{ listStyleType: 'disc' }}
                  >
                    {block.items.map((item, itemIdx) => (
                      <li key={itemIdx} className="leading-relaxed list-item">
                        {renderLearningInline(item)}
                      </li>
                    ))}
                  </ul>
                )
              }
              return (
                <p
                  key={blockIdx}
                  className="whitespace-pre-line leading-relaxed first:mt-0 last:mb-0"
                >
                  {renderLearningInline(block.lines.join('\n'))}
                </p>
              )
            })}
          </React.Fragment>
        )
      })}
    </div>
  )
}
