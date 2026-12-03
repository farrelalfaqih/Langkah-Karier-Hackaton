/**
 * Penanda level kemampuan bahasa (V5.2, master Bagian 23.6). Jika baris bahasa tidak
 * memuat salah satu penanda ini, laporan menyarankan menulis levelnya. Kamus bahasa.
 */
export const LANGUAGE_LEVEL_MARKERS: readonly string[] = [
  'native', 'bahasa ibu', 'fluent', 'fasih', 'lancar', 'professional', 'profesional', 'proficient',
  'advanced', 'mahir', 'intermediate', 'menengah', 'basic', 'dasar', 'beginner', 'pemula',
  'aktif', 'pasif', 'conversational', 'working proficiency', 'limited',
  'toefl', 'ielts', 'toeic', 'jlpt', 'hsk', 'topik', 'delf', 'goethe', 'cefr',
  'a1', 'a2', 'b1', 'b2', 'c1', 'c2', 'n1', 'n2', 'n3', 'n4', 'n5',
]

/** Awal baris atau judul bagian yang menandai daftar bahasa. */
export const LANGUAGE_LINE = /^\s*(?:bahasa|languages?|kemampuan bahasa|language skills?)\s*[:：-]\s*(.+)$/im
