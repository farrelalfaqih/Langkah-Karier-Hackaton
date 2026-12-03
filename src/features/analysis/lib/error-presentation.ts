export type AnalysisFailureCode =
  | 'CV_FILE_ERROR'
  | 'AI_CONNECTION_ERROR'
  | 'AI_CAPACITY_ERROR'
  | 'AI_CONFIGURATION_ERROR'
  | 'AI_RESPONSE_ERROR'
  | 'CREDIT_RESERVATION_ERROR'
  | 'STORAGE_ERROR'
  | 'ANALYSIS_ERROR'

export interface AnalysisFailurePresentation {
  code: AnalysisFailureCode
  title: string
  description: string
  suggestions: Array<{
    title: string
    detail: string
  }>
}

function includesAny(value: string, patterns: string[]) {
  return patterns.some((pattern) => value.includes(pattern))
}

export function getAnalysisFailurePresentation(message: string | null): AnalysisFailurePresentation {
  const normalized = (message ?? '').toLocaleLowerCase('id-ID')

  if (includesAny(normalized, [
    'file cv', 'file kosong', 'pdf', 'pembacaan pdf', 'terlalu pendek',
    'cv tidak tersedia', 'cv untuk analisis ini tidak tersedia',
  ])) {
    return {
      code: 'CV_FILE_ERROR',
      title: 'CV belum dapat dibaca',
      description: 'Dokumen CV tidak dapat dibaca dengan baik oleh sistem. File mungkin kosong, rusak, berupa hasil scan, atau sudah tidak tersedia.',
      suggestions: [
        { title: 'Periksa file CV', detail: 'Gunakan PDF yang dapat dibuka dan teksnya bisa diseleksi.' },
        { title: 'Pastikan ukuran sesuai', detail: 'Gunakan file PDF maksimal 5 MB.' },
        { title: 'Gunakan CV lain', detail: 'Unggah ulang file atau pilih CV dari CV Builder.' },
      ],
    }
  }

  if (includesAny(normalized, [
    'timeout', 'timed out', 'econn', 'socket', 'network', 'fetch failed',
    'connection', 'koneksi', 'aborterror', 'aborted', 'deadline exceeded', '408',
    'ai_gateway_timeout', 'ai_timeout', 'gateway timeout', ':504',
  ])) {
    return {
      code: 'AI_CONNECTION_ERROR',
      title: 'Koneksi ke layanan AI terputus',
      description: 'Server belum berhasil menyelesaikan komunikasi dengan layanan AI. Data dan Kreditmu tetap aman.',
      suggestions: [
        { title: 'Tunggu sebentar', detail: 'Gangguan koneksi antarserver biasanya bersifat sementara.' },
        { title: 'Coba analisis ulang', detail: 'Gunakan data yang sama setelah beberapa saat.' },
        { title: 'Jika terus berulang', detail: 'Hubungi dukungan dan sertakan kode error di halaman ini.' },
      ],
    }
  }

  if (includesAny(normalized, [
    '429', '503', 'membatasi jumlah request', 'permintaan tinggi', 'kapasitas',
    'sedang penuh', 'gangguan sementara', 'service unavailable', 'high demand',
    'ai_rate_limit', 'ai_capacity',
  ])) {
    return {
      code: 'AI_CAPACITY_ERROR',
      title: 'Layanan AI sedang sibuk',
      description: 'Kapasitas layanan AI sedang penuh atau mengalami gangguan sementara. Proses dapat dicoba kembali setelah beberapa saat.',
      suggestions: [
        { title: 'Tunggu beberapa saat', detail: 'Beri waktu agar antrean layanan kembali normal.' },
        { title: 'Coba analisis ulang', detail: 'File dan target posisi dapat digunakan kembali.' },
        { title: 'Kredit tetap aman', detail: 'Kredit dari proses gagal dikembalikan otomatis.' },
      ],
    }
  }

  if (includesAny(normalized, [
    'ai_configuration', 'api key', 'environment', 'konfigurasi', 'provider ekstraksi',
    'model infero', 'model karsa', 'model ai', 'model tidak ditemukan',
    'saldo infero', 'saldo atau kredit openrouter', 'budget sumopod',
  ])) {
    return {
      code: 'AI_CONFIGURATION_ERROR',
      title: 'Layanan AI belum siap digunakan',
      description: 'Konfigurasi layanan AI sedang membutuhkan pemeriksaan dari tim Langkah Karier.',
      suggestions: [
        { title: 'Tidak perlu ubah CV', detail: 'Masalah ini bukan disebabkan oleh isi dokumenmu.' },
        { title: 'Coba kembali nanti', detail: 'Analisis dapat diulang setelah konfigurasi diperbaiki.' },
        { title: 'Hubungi dukungan', detail: 'Sertakan kode error agar penanganan lebih cepat.' },
      ],
    }
  }

  if (includesAny(normalized, [
    'struktur', 'kontrak', 'json', 'assessment', 'hasil akhir',
    'hasil analisis tersimpan', 'hasil tahap', 'perbaikan tahap',
    'respons kosong', 'batas token', 'jawaban final',
  ])) {
    return {
      code: 'AI_RESPONSE_ERROR',
      title: 'Hasil AI belum dapat divalidasi',
      description: 'AI sudah memberikan respons, tetapi strukturnya belum memenuhi pemeriksaan kualitas sistem.',
      suggestions: [
        { title: 'Data CV tetap aman', detail: 'Dokumen yang kamu gunakan tidak berubah.' },
        { title: 'Coba analisis ulang', detail: 'Respons baru biasanya dapat menyelesaikan kendala ini.' },
        { title: 'Kredit dikembalikan', detail: 'Proses gagal tidak mengurangi Kreditmu.' },
      ],
    }
  }

  if (includesAny(normalized, ['reservasi kredit', 'kredit untuk proses'])) {
    return {
      code: 'CREDIT_RESERVATION_ERROR',
      title: 'Reservasi Kredit belum berhasil',
      description: 'Sistem belum dapat mengamankan Kredit untuk proses analisis ini.',
      suggestions: [
        { title: 'Periksa Kredit tersedia', detail: 'Pastikan saldo mencukupi untuk satu analisis.' },
        { title: 'Muat ulang saldo', detail: 'Buka halaman Paket & Kredit untuk melihat saldo terbaru.' },
        { title: 'Buat analisis baru', detail: 'Mulai kembali setelah saldo sudah tersedia.' },
      ],
    }
  }

  if (includesAny(normalized, [
    'database', 'storage', 'enoent', 'readfile', 'gagal menyimpan',
    'tidak ditemukan',
  ])) {
    return {
      code: 'STORAGE_ERROR',
      title: 'Data analisis belum dapat diakses',
      description: 'Sistem mengalami kendala saat membaca atau menyimpan data analisis.',
      suggestions: [
        { title: 'Data akun tetap aman', detail: 'Kendala terjadi saat proses, bukan pada akunmu.' },
        { title: 'Coba kembali nanti', detail: 'Tunggu beberapa saat sebelum mengulangi proses.' },
        { title: 'Hubungi dukungan', detail: 'Sertakan kode error jika masalah terus muncul.' },
      ],
    }
  }

  return {
    code: 'ANALYSIS_ERROR',
    title: 'Analisis belum berhasil',
    description: 'Terjadi kendala saat memproses CV. Data dan Kreditmu tetap aman, dan proses dapat dicoba kembali.',
    suggestions: [
      { title: 'Coba analisis ulang', detail: 'Gunakan file dan target posisi yang sama.' },
      { title: 'Tunggu beberapa saat', detail: 'Gangguan sistem mungkin hanya bersifat sementara.' },
      { title: 'Hubungi dukungan', detail: 'Sertakan kode error jika masalah berlanjut.' },
    ],
  }
}
