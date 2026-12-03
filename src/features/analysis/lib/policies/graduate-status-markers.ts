/**
 * Penanda status sudah lulus (V5.2, master Bagian 23.6). Dipakai untuk cek konsistensi
 * `status_date_conflict`: profil menyebut sudah lulus, tetapi tanggal lulus masih di masa depan.
 * Kamus bahasa, bukan kamus bidang.
 */
export const GRADUATE_STATUS_MARKERS: readonly string[] = [
  'lulusan', 'telah lulus', 'sudah lulus', 'alumni', 'alumnus', 'alumna', 'sarjana baru',
  'graduate', 'graduated', 'fresh graduate', 'recent graduate', 'alumni of',
]

/** Penanda yang menegaskan masih kuliah; jika ada, cek konsistensi dilewati. */
export const STUDENT_STATUS_MARKERS: readonly string[] = [
  'mahasiswa', 'mahasiswi', 'tingkat akhir', 'semester', 'perkiraan lulus', 'expected graduation',
  'undergraduate student', 'final year', 'final-year', 'student',
]
