import { unlink } from 'fs/promises'

/**
 * Hapus file fisik dengan aman untuk jalur retensi/purge.
 *
 * TIDAK PERNAH melempar: kegagalan unlink tidak boleh menggagalkan proses
 * database yang sudah selesai. Hasil dikembalikan sebagai outcome supaya
 * pemanggil bisa menghitungnya untuk laporan.
 *
 * Privasi: log hanya memuat errno code, bukan path file.
 */
export type FileCleanupOutcome = 'removed' | 'missing' | 'error'

export async function removeFileSafe(filePath: string): Promise<FileCleanupOutcome> {
  try {
    await unlink(filePath)
    return 'removed'
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code === 'ENOENT') return 'missing'
    console.error('FILE_UNLINK_FAILED', code ?? 'UNKNOWN_ERROR')
    return 'error'
  }
}
