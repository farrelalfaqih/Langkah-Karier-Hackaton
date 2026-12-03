import katex from 'katex'

function renderMath(source: string, displayMode: boolean, original: string) {
  if (source.length > 1_000) return <code className="break-all text-amber-700">{original}</code>
  try {
    const html = katex.renderToString(source, {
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

function renderBold(text: string) {
  return text.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*|(?<!\S)\*[\p{L}\p{N}][\p{L}\p{N}_-]*)/gu).map((part, index) => {
    if (/^\*\*[^*\n]+\*\*$/.test(part)) return <strong key={index} className="font-bold">{part.slice(2, -2)}</strong>
    if (/^\*[^*\s](?:[^*\n]*?[^*\s])?\*$/.test(part)) return <strong key={index} className="font-bold">{part.slice(1, -1)}</strong>
    if (/^\*[\p{L}\p{N}][\p{L}\p{N}_-]*$/u.test(part)) return <strong key={index} className="font-bold">{part.slice(1)}</strong>
    return part
  })
}

function renderInline(text: string) {
  return text.split(/(\\\([^\r\n]*?\\\))/g).map((part, index) => {
    if (part.startsWith('\\(') && part.endsWith('\\)')) {
      return <span key={index} className="inline-block max-w-full align-middle">{renderMath(part.slice(2, -2), false, part)}</span>
    }
    return renderBold(part)
  })
}

function renderTextBlocks(text: string) {
  const blocks: Array<{ type: 'text' | 'list'; lines: string[] }> = []
  for (const line of text.split(/\r?\n/)) {
    const bullet = /^\s*[-•*]\s+(.+)$/.exec(line)
    const type = bullet ? 'list' : 'text'
    const last = blocks.at(-1)
    if (last?.type === type) last.lines.push(bullet?.[1] ?? line)
    else blocks.push({ type, lines: [bullet?.[1] ?? line] })
  }

  return blocks.map((block, index) => block.type === 'list'
    ? <ul key={index} className="list-disc space-y-1 pl-5">{block.lines.map((item, itemIndex) => <li key={itemIndex}>{renderInline(item)}</li>)}</ul>
    : <p key={index} className="whitespace-pre-wrap" style={{ tabSize: 4 }}>{renderInline(block.lines.join('\n'))}</p>,
  )
}

export function TryoutFormattedText({ text, justify = false }: { text: string; justify?: boolean }) {
  const segments = text.split(/(\\\[[\s\S]*?\\\])/g)
  return <div className={`min-w-0 space-y-2${justify ? ' text-justify' : ''}`}>{segments.map((segment, index) => {
    if (segment.startsWith('\\[') && segment.endsWith('\\]')) {
      return <div key={index} className="min-w-0 overflow-x-auto py-1">{renderMath(segment.slice(2, -2), true, segment)}</div>
    }
    let formatted = segment
    if (index > 0) formatted = formatted.replace(/^\r?\n/, '')
    if (index < segments.length - 1) formatted = formatted.replace(/\r?\n$/, '')
    return formatted ? renderTextBlocks(formatted) : null
  })}</div>
}
