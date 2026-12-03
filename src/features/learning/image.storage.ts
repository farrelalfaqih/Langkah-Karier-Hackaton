import 'server-only'

import { mkdir, readFile, writeFile } from 'fs/promises'
import path from 'path'
import sharp from 'sharp'
import { learningImageRoot } from './image-path'

export { removeLearningImage } from './image-path'

export async function storeLearningImage(id: string, file: File) {
  if (file.size < 1 || file.size > 5 * 1024 * 1024) throw new Error('Gambar maksimal 5 MB.')
  const buffer = Buffer.from(await file.arrayBuffer())
  const metadata = await sharp(buffer).metadata().catch(() => null)
  if (!metadata || !['jpeg', 'png', 'webp'].includes(metadata.format ?? '')) throw new Error('Gambar harus JPG, PNG, atau WebP.')
  const output = await sharp(buffer).rotate().resize({ width: 1800, withoutEnlargement: true }).webp({ quality: 85 }).toBuffer()
  if (output.length > 5 * 1024 * 1024) throw new Error('Gambar hasil pengolahan melebihi 5 MB.')
  await mkdir(learningImageRoot, { recursive: true })
  await writeFile(path.join(/*turbopackIgnore: true*/ learningImageRoot, id), output, { flag: 'wx', mode: 0o640 })
  return { mime: 'image/webp', byteSize: output.length }
}

export async function readLearningImage(id: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new Error('ID gambar tidak valid.')
  return readFile(path.join(/*turbopackIgnore: true*/ learningImageRoot, id))
}
