import 'server-only'

import { randomUUID } from 'crypto'
import { mkdir, readFile, unlink, writeFile } from 'fs/promises'
import path from 'path'

const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const IMAGE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function resolveStorageRoot(): string {
  const explicit = process.env.TRYOUT_IMAGE_STORAGE_ROOT?.trim()
  if (explicit) return explicit

  const baseRoot = process.env.STORAGE_ROOT?.trim()
  if (baseRoot) return path.join(baseRoot, 'tryout-images')

  return process.platform === 'win32'
    ? path.join(process.cwd(), '.local-data', 'tryout-images')
    : '/var/lib/langkahkarier/storage/tryout-images'
}

export const TRYOUT_IMAGE_STORAGE_ROOT = path.resolve(/*turbopackIgnore: true*/
  resolveStorageRoot(),
)

export function isValidTryoutImageId(imageId: string): boolean {
  return IMAGE_ID_PATTERN.test(imageId)
}

function detectImage(buffer: Buffer) {
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png'
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg'
  if (buffer.length >= 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp'
  return null
}

function resolveImagePath(imageId: string) {
  if (!IMAGE_ID_PATTERN.test(imageId)) return null
  const resolved = path.resolve(TRYOUT_IMAGE_STORAGE_ROOT, imageId)
  return resolved.startsWith(`${TRYOUT_IMAGE_STORAGE_ROOT}${path.sep}`) ? resolved : null
}

export async function storeTryoutImage(file: File) {
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) throw new Error('Gambar harus berukuran maksimal 5 MB.')
  const buffer = Buffer.from(await file.arrayBuffer())
  const mime = detectImage(buffer)
  if (!mime) throw new Error('Format gambar harus JPG, PNG, atau WebP.')
  await mkdir(TRYOUT_IMAGE_STORAGE_ROOT, { recursive: true })
  const imageId = randomUUID()
  await writeFile(path.join(/*turbopackIgnore: true*/ TRYOUT_IMAGE_STORAGE_ROOT, imageId), buffer, { flag: 'wx', mode: 0o640 })
  return { imageId, mime }
}

export async function readTryoutImage(imageId: string) {
  const imagePath = resolveImagePath(imageId)
  if (!imagePath) throw new Error('ID gambar tidak valid.')
  const data = await readFile(/*turbopackIgnore: true*/ imagePath)
  const mime = detectImage(data)
  if (!mime) throw new Error('Isi gambar tidak valid.')
  return { data, mime }
}

export async function removeTryoutImage(imageId: string | null | undefined) {
  if (!imageId) return
  const imagePath = resolveImagePath(imageId)
  if (imagePath) await unlink(/*turbopackIgnore: true*/ imagePath).catch(() => undefined)
}

