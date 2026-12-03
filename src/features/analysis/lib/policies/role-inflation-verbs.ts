/**
 * Kata kerja yang berpotensi menaikkan peran (V5.2, master Bagian 23.3 dan 23.6).
 *
 * Dipakai hanya untuk SOROTAN (`review`), tidak pernah mengganti kalimat otomatis.
 * Sorotan muncul hanya jika kata kerja ini ada di draf tetapi tidak ada di teks
 * sumber entry. Kamus bahasa, bukan bidang.
 */
export const ROLE_INFLATION_VERBS: readonly string[] = [
  // id
  'memimpin', 'mengepalai', 'mengetuai', 'menginisiasi', 'menggagas', 'memutuskan', 'menetapkan',
  'mengarahkan', 'membawahi', 'mendirikan', 'merancang strategi', 'menangani sendiri',
  'bertanggung jawab penuh', 'mengelola tim', 'mengawasi tim', 'menyetujui',
  // en
  'led', 'lead', 'headed', 'spearheaded', 'founded', 'initiated', 'decided', 'directed',
  'managed a team', 'supervised', 'oversaw', 'owned', 'approved', 'championed',
]
