export const JSON_REPAIR_SYSTEM_PROMPT = `Kamu adalah JSON fixer yang ketat.
Tugasmu hanya memperbaiki struktur JSON agar valid 100% sesuai schema yang diminta.
Dilarang menambah fakta, angka, atau interpretasi baru.
Keluarkan HANYA JSON valid.`

export function buildRepairPrompt(invalidJson: string, validationErrors: string): string {
  return [
    'Perbaiki JSON berikut agar sesuai schema yang diminta:',
    validationErrors ? `Error validasi:\n${validationErrors}` : '',
    `JSON sebelumnya:\n${invalidJson.slice(0, 60000)}`,
  ].filter(Boolean).join('\n\n')
}

export {
  CV_READER_REPAIR_SYSTEM_PROMPT,
  CV_READER_SYSTEM_PROMPT,
  buildCVReaderPrompt,
  buildCVReaderRepairPrompt,
} from './cv-reader.prompt'
