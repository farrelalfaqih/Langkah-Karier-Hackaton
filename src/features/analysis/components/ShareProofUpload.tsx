'use client'

import * as React from 'react'
import {
  ImageIcon,
  XIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface ShareProofUploadProps {
  value: File | null
  onChange: (file: File | null) => void
  error?: string
  disabled?: boolean
}

const MAX_FILE_SIZE = 5 * 1024 * 1024

const ALLOWED_TYPES = [
  'image/jpeg',
  'image/png',
]

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function ShareProofUpload({
  value,
  onChange,
  error,
  disabled,
}: ShareProofUploadProps) {
  const [isDragOver, setIsDragOver] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement>(null)

  const handleFile = (file: File | undefined) => {
    if (!file) return

    if (!ALLOWED_TYPES.includes(file.type)) {
      onChange(null)
      return
    }

    if (file.size > MAX_FILE_SIZE) {
      onChange(null)
      return
    }

    onChange(file)
  }

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault()
    setIsDragOver(false)

    if (disabled) return

    handleFile(event.dataTransfer.files[0])
  }

  const handleDragOver = (event: React.DragEvent) => {
    event.preventDefault()

    if (!disabled) {
      setIsDragOver(true)
    }
  }

  const handleDragLeave = () => {
    setIsDragOver(false)
  }

  const handleInputChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    handleFile(event.target.files?.[0])

    event.target.value = ''
  }

  const handleKeyDown = (
    event: React.KeyboardEvent,
  ) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      inputRef.current?.click()
    }
  }

  return (
    <div className="w-full">
      {!value ? (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-label="Upload bukti share Instagram"
          onClick={() =>
            !disabled && inputRef.current?.click()
          }
          onKeyDown={handleKeyDown}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={cn(
            'flex min-h-[106px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed px-6 py-4 text-center transition-colors',
            isDragOver
              ? 'border-brand-500 bg-brand-50'
              : 'border-[color:var(--hx-a9c5ef)] bg-[color:var(--hx-fbfdff)] hover:border-brand-500 hover:bg-[color:var(--hx-f3f8ff)]',
            disabled &&
              'pointer-events-none opacity-60',
            error &&
              'border-red-400 bg-red-50',
          )}
        >
          <ImageIcon
            className={cn(
              'h-7 w-7',
              isDragOver
                ? 'text-brand-600'
                : 'text-[color:var(--hx-6d8bc1)]',
            )}
          />

          <div>
            <p className="text-sm font-semibold text-[color:var(--hx-091b4a)]">
              {isDragOver
                ? 'Lepaskan bukti di sini'
                : 'Seret & lepas screenshot di sini'}
            </p>

            <p className="mt-0.5 text-xs text-[color:var(--hx-607ca7)]">
              atau{' '}
              <span className="font-medium text-brand-600 underline underline-offset-2">
                pilih foto
              </span>{' '}dari perangkatmu
            </p>
            <p className="mt-1 text-[11px] text-[color:var(--hx-607ca7)]">Format: JPG/PNG · Maks. 5 MB</p>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3">
          <div className="icon-tile text-brand-600 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50">
            <ImageIcon className="icon-art h-5 w-5 text-brand-700" />
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-neutral-900">
              {value.name}
            </p>

            <p className="text-xs text-neutral-500">
              {formatFileSize(value.size)}
            </p>
          </div>

          {!disabled && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="shrink-0 rounded-md p-1 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-600"
              aria-label="Hapus bukti share"
            >
              <XIcon className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png"
        className="sr-only"
        onChange={handleInputChange}
        disabled={disabled}
        aria-hidden="true"
      />

      {error && (
        <p className="mt-1.5 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  )
}
