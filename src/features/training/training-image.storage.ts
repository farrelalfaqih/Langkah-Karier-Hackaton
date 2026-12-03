import 'server-only'

import { randomUUID } from 'crypto'
import { mkdir, readFile, unlink, writeFile } from 'fs/promises'
import path from 'path'

const MAX_IMAGE_BYTES = 5 * 1024 * 1024

function resolveTrainingImageRoot(): string {
  const explicit = process.env.TRAINING_IMAGE_STORAGE_ROOT?.trim()
  if (explicit) return explicit

  const baseRoot = process.env.STORAGE_ROOT?.trim()
  if (baseRoot) return path.join(baseRoot, 'training-images')

  return process.platform === 'win32'
    ? path.join(process.cwd(), '.local-data', 'training-images')
    : '/var/lib/langkahkarier/storage/training-images'
}

export const TRAINING_IMAGE_STORAGE_ROOT = path.resolve(/*turbopackIgnore: true*/
  resolveTrainingImageRoot(),
)

function detectImage(buffer: Buffer) {
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return { mime: 'image/png', extension: '.png' }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return { mime: 'image/jpeg', extension: '.jpg' }
  if (buffer.length >= 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') return { mime: 'image/webp', extension: '.webp' }
  return null
}

function resolveImagePath(imagePath: string) {
  const resolved = path.resolve(imagePath)
  return resolved.startsWith(`${TRAINING_IMAGE_STORAGE_ROOT}${path.sep}`) ? resolved : null
}

export async function storeTrainingImage(file: File) {
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) throw new Error('Gambar pelatihan harus berukuran maksimal 5 MB.')
  const buffer = Buffer.from(await file.arrayBuffer())
  const detected = detectImage(buffer)
  if (!detected) throw new Error('Format gambar pelatihan harus JPG, PNG, atau WebP.')
  await mkdir(TRAINING_IMAGE_STORAGE_ROOT, { recursive: true })
  const imagePath = path.join(/*turbopackIgnore: true*/ TRAINING_IMAGE_STORAGE_ROOT, `${randomUUID()}${detected.extension}`)
  await writeFile(imagePath, buffer, { flag: 'wx', mode: 0o640 })
  return { path: imagePath, mime: detected.mime }
}

export async function readTrainingImage(imagePath: string) {
  const resolved = resolveImagePath(imagePath)
  if (!resolved) throw new Error('Lokasi gambar pelatihan tidak valid.')
  return readFile(/*turbopackIgnore: true*/ resolved)
}

export async function removeTrainingImage(imagePath: string | null | undefined) {
  if (!imagePath) return
  const resolved = resolveImagePath(imagePath)
  if (resolved) await unlink(/*turbopackIgnore: true*/ resolved).catch(() => undefined)
}
