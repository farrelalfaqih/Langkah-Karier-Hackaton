/**
 * Penanda tujuan dan hasil (V5.2, master Bagian 23.3 dan 23.6). Dipakai hanya untuk
 * SOROTAN `goal_as_result`, tidak pernah mengganti kalimat otomatis. Kamus bahasa.
 */

/** Frasa tujuan: hasilnya belum tentu tercapai. */
export const GOAL_MARKERS: readonly string[] = [
  'untuk', 'agar', 'supaya', 'guna', 'demi', 'bertujuan', 'dengan tujuan', 'diharapkan',
  'to', 'in order to', 'aiming to', 'aimed at', 'so that', 'intended to',
]

/** Frasa yang menyatakan hasil sudah tercapai. */
export const RESULT_MARKERS: readonly string[] = [
  'berhasil', 'sukses', 'mampu meningkatkan', 'menghasilkan', 'sehingga', 'yang membuat',
  'terbukti', 'tercapai', 'achieved', 'resulted in', 'resulting in', 'successfully', 'which led to',
  'leading to', 'delivered',
]
