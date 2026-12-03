'use client'

import * as React from 'react'
import { UploadCloudIcon, XIcon } from 'lucide-react'
import { FileTextIcon } from '@/components/ui/illustrated-icons'
import { cn } from '@/lib/utils'

interface UploadZoneProps {
  value: File | null
  onChange: (file: File | null) => void
  error?: string
  disabled?: boolean
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function UploadZone({ value, onChange, error, disabled }: UploadZoneProps) {
  const [isDragOver, setIsDragOver] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement>(null)

  const handleFile = (file: File | undefined) => {
    if (!file) return
    if (file.type !== 'application/pdf') {
      onChange(null)
      return
    }
    onChange(file)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(false)
    if (disabled) return
    handleFile(e.dataTransfer.files[0])
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    if (!disabled) setIsDragOver(true)
  }

  const handleDragLeave = () => setIsDragOver(false)

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFile(e.target.files?.[0])
    // reset input so same file can be re-selected
    e.target.value = ''
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      inputRef.current?.click()
    }
  }

  return (
    <div className="w-full">
      {!value ? (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-label="Upload CV PDF"
          onClick={() => !disabled && inputRef.current?.click()}
          onKeyDown={handleKeyDown}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={cn(
            'flex min-h-[150px] cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-6 py-5 text-center transition-colors',
            isDragOver
              ? 'border-brand-500 bg-brand-50'
              : 'border-[color:var(--hx-a9c5ef)] bg-[color:var(--hx-fbfdff)] hover:border-brand-500 hover:bg-[color:var(--hx-f3f8ff)]',
            disabled && 'pointer-events-none opacity-60',
            error && 'border-red-400 bg-red-50'
          )}
        >
          <UploadCloudIcon className="h-10 w-10 text-brand-600" />
          <div>
            <p className="text-sm font-semibold text-[color:var(--hx-091b4a)]">
              {isDragOver ? 'Lepaskan file di sini' : 'Seret & lepas CV kamu di sini'}
            </p>
            <p className="mt-1 text-xs text-[color:var(--hx-607ca7)]">
              atau{' '}
              <span className="font-medium text-brand-600 underline underline-offset-2">
                pilih file
              </span>{' '}dari perangkatmu
            </p>
            <p className="mt-1.5 text-[11px] text-[color:var(--hx-607ca7)]">Format: PDF saja · Maks. 5 MB</p>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3">
          <div className="icon-tile text-brand-600 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50">
            <FileTextIcon className="icon-art h-5 w-5 text-brand-700" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-neutral-900">{value.name}</p>
            <p className="text-xs text-neutral-500">{formatFileSize(value.size)}</p>
          </div>
          {!disabled && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="shrink-0 rounded-md p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 transition-colors"
              aria-label="Hapus file"
            >
              <XIcon className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        className="sr-only"
        onChange={handleInputChange}
        disabled={disabled}
        aria-hidden="true"
      />

      {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
    </div>
  )
}
