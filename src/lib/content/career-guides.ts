export type GuideSection = {
  heading: string
  paragraphs: string[]
  bullets?: string[]
  image?: {
    src: string
    alt: string
  }
}

export type CareerGuide = {
  slug: string
  title: string
  description: string
  category: string
  tags: string[]
  featured?: boolean
  publishedAt: string
  updatedAt: string
  readTime: string
  authorName?: string
  coverImageUrl?: string
  sections: GuideSection[]
}

export const careerGuides: CareerGuide[] = [
  {
    slug: 'cara-kerja-cv-builder',
    title: 'Cara Kerja CV Builder Langkah Karier: dari Template sampai PDF',
    description:
      'Panduan rinci namun singkat menggunakan CV Builder: memilih template, mengisi data dengan bantuan AI, mengatur bahasa, hingga mengunduh CV siap melamar.',
    category: 'Panduan CV',
    tags: ['CV Builder', 'Langkah Karier', 'Tips CV'],
    featured: true,
    publishedAt: '2026-10-25',
    updatedAt: '2026-10-25',
    readTime: '6 menit baca',
    coverImageUrl: '/images/illustrations/cv-builder-flow.svg',
    sections: [
      {
        heading: 'Ringkasan cara kerja',
        paragraphs: [
          'CV Builder disusun sebagai wizard empat langkah. Satu halaman per langkah, draft tersimpan otomatis setiap kali kamu berpindah langkah, dan kamu bisa mundur mengubah isi kapan saja.',
        ],
        bullets: [
          'Langkah 1 — pilih template dan beri nama CV.',
          'Langkah 2 — tentukan posisi tujuan, level karier, bahasa, dan tempel deskripsi lowongan.',
          'Langkah 3 — lengkapi seluruh isi CV dengan bantuan AI per bagian.',
          'Langkah 4 — periksa pratinjau lalu unduh sebagai PDF.',
        ],
        image: {
          src: '/images/illustrations/cv-builder-illustration.webp',
          alt: 'Ilustrasi cara kerja CV Builder Langkah Karier',
        },
      },
      {
        heading: 'Mulai cepat: ambil dari CV yang sudah dianalisis',
        paragraphs: [
          'Kalau kamu pernah menjalankan Analisis CV, kamu tidak perlu mengetik ulang apa pun. Di halaman CV Saya, buka bagian Ambil dari Analisis CV, pilih analisis yang sudah selesai dan bahasanya, lalu klik Buat Draft dari Analisis.',
          'AI akan menyusun draft lengkap dari isi CV aslimu dalam hitungan detik. Kamu langsung masuk ke langkah 3 dengan data yang sudah terisi tinggal dirapikan.',
        ],
        bullets: [
          'Pilih analisis mana yang mau dijadikan draft (maksimal 5 terakhir).',
          'Pilih Bahasa Indonesia atau English sejak awal.',
          'CV hasil scan yang tidak bisa dibaca otomatis akan diminta diisi manual.',
        ],
      },
      {
        heading: 'Langkah 1 — pilih template dan beri nama CV',
        paragraphs: [
          'Beri nama draft agar mudah dicari nanti, misalnya sesuai posisi yang dilamar. Lalu pilih satu dari empat template. Isi CV tidak berubah saat kamu berganti template, jadi bebas mencoba-coba tampilan.',
        ],
        bullets: [
          'Nama CV tampil di daftar CV Saya dan bisa diubah kapan saja.',
          'Empat pilihan template: Profesional, Modern, Minimalis, dan Kreatif.',
        ],
      },
      {
        heading: 'Langkah 2 — tentukan target karier dan bahasa',
        paragraphs: [
          'Langkah ini singkat tetapi paling menentukan kualitas saran AI. Semua hasil AI di langkah berikutnya mengikuti apa yang kamu isi di sini.',
        ],
        bullets: [
          'Target Posisi yang Dilamar: tulis spesifik, misalnya Data Analyst, bukan sekadar Analyst.',
          'Level Karier: Magang, Fresh Graduate, Junior, Mid-Level, atau Senior.',
          'Bahasa CV: AI menulis seluruh ringkasan dan deskripsi dalam bahasa pilihanmu.',
          'Deskripsi Pekerjaan (opsional): tempel lowongan agar saran AI lebih relevan.',
        ],
      },
      {
        heading: 'Langkah 3 — lengkapi data CV dengan bantuan AI',
        paragraphs: [
          'Ini halaman terpanjang, tapi tersusun rapi per bagian: Data Diri, Tentang Saya, Pengalaman (kerja, organisasi, proyek), Pendidikan, lalu Skills dan Sertifikasi.',
          'Setiap deskripsi punya tombol Periksa dengan AI yang menilai tulisanmu dan menyarankan versi lebih jelas serta ATS-friendly. Prinsipnya: AI hanya merapikan bahasa berdasarkan data yang kamu tulis, tidak pernah menambah pengalaman atau angka yang tidak ada.',
        ],
        bullets: [
          'Data Diri: nama otomatis dari Profil, lengkapi kontak dan tautan profesional.',
          'Ringkasan Profesional: tulis dulu garis besarnya, lalu klik Optimalkan dengan AI.',
          'Pengalaman: satu aktivitas atau hasil per baris — tiap baris jadi satu poin di CV.',
          'Prompt Khusus: arahkan fokus AI, misalnya tonjolkan kemampuan analisis data.',
          'Semua hasil AI tetap bisa kamu edit manual sebelum disimpan.',
        ],
      },
      {
        heading: 'Langkah 4 — periksa pratinjau dan unduh PDF',
        paragraphs: [
          'Pratinjau menampilkan CV persis seperti hasil cetaknya. Periksa sekali lagi, perbaiki bila perlu, lalu unduh.',
        ],
        bullets: [
          'Gunakan Cetak / Simpan PDF untuk mengunduh CV sebagai PDF.',
          'Simpan beberapa versi dengan nama berbeda untuk lowongan yang berbeda.',
          'Lanjutkan ke Tracker Lamaran untuk memantau proses tiap lamaran.',
        ],
      },
      {
        heading: 'Hal yang perlu kamu ketahui',
        paragraphs: [
          'Fitur AI pada CV Builder menggunakan paket Langkah Go dengan batas pemakaian wajar. Kegagalan pemrosesan tidak mengurangi kuota, dan draft kamu selalu aman tersimpan meski proses AI gagal.',
          'Terakhir: CV terbaik tetap CV yang jujur. Gunakan AI untuk merapikan penyajian, pastikan semua angka dan pengalaman benar-benar milikmu.',
        ],
      },
    ],
  },
  {
    slug: 'cara-membuat-cv-ats-friendly',
    title: 'Cara Membuat CV ATS-Friendly yang Mudah Dibaca Recruiter',
    description:
      'Panduan praktis menyusun struktur, kata kunci, pengalaman, dan format CV ATS-friendly tanpa mengorbankan keterbacaan.',
    category: 'Panduan CV',
    tags: ['CV ATS', 'Format CV', 'Kata Kunci'],
    featured: true,
    publishedAt: '2026-10-07',
    updatedAt: '2026-10-07',
    readTime: '7 menit baca',
    sections: [
      {
        heading: 'Apa yang dimaksud dengan CV ATS-friendly?',
        paragraphs: [
          'CV ATS-friendly adalah CV yang informasinya dapat dibaca dengan jelas oleh Applicant Tracking System sekaligus mudah dipahami recruiter. Tujuannya bukan mengejar format tertentu secara membabi buta, tetapi memastikan jabatan, periode kerja, pendidikan, keahlian, dan pencapaian dapat dikenali tanpa menebak-nebak.',
          'Sistem ATS berbeda-beda. Karena itu, tidak ada satu template yang menjamin kelolosan. Struktur yang konsisten, isi yang relevan, dan dokumen yang dapat dibaca tetap menjadi fondasi paling aman.',
        ],
      },
      {
        heading: 'Gunakan struktur CV yang mudah dipindai',
        paragraphs: [
          'Mulai dengan identitas dan kontak, lalu ringkasan profesional, pengalaman, pendidikan, keahlian, dan bagian pendukung yang benar-benar relevan. Gunakan judul bagian yang umum agar pembaca langsung memahami isi setiap blok.',
        ],
        bullets: [
          'Letakkan nama, email, nomor telepon, lokasi, dan tautan profesional di bagian atas.',
          'Tulis pengalaman terbaru lebih dahulu dengan urutan waktu terbalik.',
          'Gunakan tanggal dengan format yang konsisten pada seluruh pengalaman dan pendidikan.',
          'Hindari tabel rumit, ikon tanpa teks, dan elemen dekoratif yang mengganggu isi.',
        ],
      },
      {
        heading: 'Sesuaikan kata kunci dengan lowongan',
        paragraphs: [
          'Baca deskripsi pekerjaan dan tandai keterampilan, alat, tanggung jawab, serta istilah industri yang memang kamu kuasai. Gunakan istilah tersebut secara alami pada ringkasan, pengalaman, atau bagian keahlian.',
          'Jangan menyalin seluruh deskripsi pekerjaan dan jangan memasukkan kata kunci yang tidak dapat kamu pertanggungjawabkan. Relevansi lebih penting daripada jumlah kata kunci.',
        ],
      },
      {
        heading: 'Tulis pengalaman dengan konteks dan hasil',
        paragraphs: [
          'Setiap poin pengalaman sebaiknya menjelaskan tindakan, konteks, dan dampak. Jika tersedia, gunakan angka yang akurat untuk memberi skala. Contohnya, jelaskan berapa banyak data yang dikelola, berapa lama proses dipercepat, atau berapa anggota tim yang terlibat.',
        ],
        bullets: [
          'Kurang kuat: Bertanggung jawab membuat laporan mingguan.',
          'Lebih jelas: Menyusun laporan operasional mingguan untuk tiga divisi dan mengurangi waktu rekap manual melalui template terstandar.',
          'Pastikan semua angka, hasil, dan peran benar-benar sesuai pengalamanmu.',
        ],
      },
      {
        heading: 'Periksa ulang sebelum mengirim',
        paragraphs: [
          'Buka kembali dokumen hasil akhir dan pastikan tidak ada teks yang terpotong, tautan rusak, atau informasi yang sudah kedaluwarsa. Beri nama file yang profesional, misalnya Nama_Posisi_CV.pdf.',
          'Kamu juga dapat menggunakan CV Analyzer Langkah Karier untuk membantu memeriksa struktur dan relevansi. Anggap hasil analisis sebagai bahan tinjauan, bukan jaminan lolos atau pengganti penilaianmu sendiri.',
        ],
      },
    ],
  },
  {
    slug: 'cara-menulis-pengalaman-kerja-di-cv',
    title: 'Cara Menulis Pengalaman Kerja di CV agar Lebih Meyakinkan',
    description:
      'Pelajari cara menulis pengalaman kerja, magang, PKL, freelance, dan organisasi dengan deskripsi yang ringkas serta relevan.',
    category: 'Penulisan CV',
    tags: ['Pengalaman Kerja', 'CV', 'Fresh Graduate'],
    publishedAt: '2026-10-07',
    updatedAt: '2026-10-07',
    readTime: '6 menit baca',
    sections: [
      {
        heading: 'Pilih pengalaman yang mendukung posisi tujuan',
        paragraphs: [
          'Pengalaman di CV tidak harus terbatas pada pekerjaan tetap. Magang, PKL, freelance, proyek, organisasi, dan kegiatan relawan dapat dipakai bila menunjukkan keterampilan yang relevan dengan posisi tujuan.',
          'Prioritaskan pengalaman yang paling kuat dan baru. Jika pengalamanmu cukup banyak, ringkas pengalaman lama yang tidak lagi mendukung arah kariermu.',
        ],
      },
      {
        heading: 'Tuliskan identitas pengalaman secara konsisten',
        paragraphs: [
          'Sebutkan posisi, nama perusahaan atau organisasi, jenis pengalaman, serta periode mulai dan selesai. Informasi ini memberi konteks sebelum recruiter membaca uraian pekerjaanmu.',
        ],
        bullets: [
          'Posisi atau peran yang dijalankan.',
          'Nama perusahaan, organisasi, atau klien.',
          'Jenis pengalaman, misalnya pekerjaan tetap, kontrak, magang, PKL, atau freelance.',
          'Periode dalam format bulan dan tahun yang konsisten.',
        ],
      },
      {
        heading: 'Gunakan pola tindakan, tugas, dan dampak',
        paragraphs: [
          'Awali poin dengan kata kerja yang spesifik, lalu jelaskan apa yang dikerjakan dan mengapa pekerjaan itu penting. Tambahkan hasil jika kamu memiliki data yang dapat diverifikasi.',
          'Contoh: Mengelola kalender konten untuk tiga kanal media sosial dan meningkatkan konsistensi publikasi dari dua menjadi lima konten per minggu. Kalimat ini menjelaskan tindakan, lingkup, dan perubahan yang dihasilkan.',
        ],
      },
      {
        heading: 'Bagaimana jika belum punya pencapaian berbentuk angka?',
        paragraphs: [
          'Tidak semua pekerjaan memiliki hasil berupa persentase atau pendapatan. Kamu tetap bisa menjelaskan volume pekerjaan, frekuensi, kompleksitas, pihak yang dilayani, alat yang digunakan, atau perbaikan proses.',
        ],
        bullets: [
          'Jumlah dokumen, pelanggan, proyek, acara, atau anggota tim yang ditangani.',
          'Sistem, metode, dan perangkat yang digunakan.',
          'Peranmu dalam kolaborasi atau penyelesaian masalah.',
          'Standar kualitas, ketepatan waktu, atau konsistensi yang berhasil dijaga.',
        ],
      },
      {
        heading: 'Hindari uraian yang terlalu umum',
        paragraphs: [
          'Kalimat seperti “bertanggung jawab atas administrasi” belum menjelaskan kemampuanmu. Berikan konteks: dokumen apa yang dikelola, untuk siapa, menggunakan alat apa, dan bagaimana hasilnya digunakan.',
          'Setelah selesai, baca setiap poin dan tanyakan apakah recruiter dapat memahami kontribusimu tanpa mengetahui kondisi internal tempat kerja. Jika belum, tambahkan konteks yang diperlukan tanpa membocorkan informasi rahasia.',
        ],
      },
    ],
  },
  {
    slug: 'cara-memantau-lamaran-kerja',
    title: 'Cara Memantau Lamaran Kerja agar Tidak Ada Proses yang Terlewat',
    description:
      'Panduan mencatat status, jadwal, sumber lowongan, tindak lanjut, dan hasil lamaran untuk evaluasi pencarian kerja.',
    category: 'Strategi Melamar',
    tags: ['Tracker Lamaran', 'Job Search', 'Follow Up'],
    publishedAt: '2026-10-07',
    updatedAt: '2026-10-07',
    readTime: '5 menit baca',
    sections: [
      {
        heading: 'Mengapa lamaran kerja perlu dicatat?',
        paragraphs: [
          'Saat melamar ke beberapa perusahaan, detail posisi dan jadwal mudah tercampur. Catatan yang teratur membantu kamu menyiapkan interview, mengirim tindak lanjut pada waktu yang tepat, dan menghindari pengiriman lamaran ganda.',
          'Tracker juga membantu evaluasi. Kamu dapat melihat jenis posisi, kanal lowongan, atau versi CV mana yang paling sering mendapatkan respons.',
        ],
      },
      {
        heading: 'Data minimum yang sebaiknya disimpan',
        paragraphs: [
          'Catat informasi yang benar-benar membantu tindakan berikutnya. Hindari memenuhi tracker dengan detail yang tidak pernah kamu gunakan.',
        ],
        bullets: [
          'Nama perusahaan dan posisi yang dilamar.',
          'Tautan atau sumber lowongan.',
          'Tanggal melamar dan batas akhir lowongan jika tersedia.',
          'Status terakhir: Applied, Screening, Interview, Offer, atau Rejected.',
          'Kontak recruiter, jadwal, dan catatan tindak lanjut bila relevan.',
        ],
      },
      {
        heading: 'Perbarui status setelah ada perubahan',
        paragraphs: [
          'Jadikan pembaruan tracker sebagai kebiasaan singkat setelah mengirim lamaran atau menerima email. Informasi yang terlambat diperbarui akan mengurangi manfaat tracker dan berisiko membuat persiapanmu tidak akurat.',
          'Gunakan catatan untuk menyimpan hal penting, misalnya format interview, dokumen yang diminta, nama pewawancara, atau tenggat tes. Jangan menyimpan kata sandi atau informasi sensitif yang tidak diperlukan.',
        ],
      },
      {
        heading: 'Lakukan tindak lanjut secara profesional',
        paragraphs: [
          'Jika perusahaan memberikan estimasi waktu, tunggu hingga periode tersebut selesai. Jika tidak ada informasi, tindak lanjut singkat setelah beberapa hari kerja dapat dilakukan selama disampaikan dengan sopan dan tidak berulang-ulang.',
          'Sebutkan nama, posisi yang dilamar, tanggal proses terakhir, dan pertanyaan yang jelas. Tujuannya meminta pembaruan, bukan mendesak recruiter mengambil keputusan.',
        ],
      },
      {
        heading: 'Evaluasi pola setiap beberapa minggu',
        paragraphs: [
          'Periksa rasio lamaran yang mendapat respons, tahapan tempat proses paling sering berhenti, dan sumber lowongan yang paling relevan. Gunakan data ini untuk memperbaiki CV, menyesuaikan target posisi, atau meningkatkan persiapan interview.',
          'Jumlah lamaran bukan satu-satunya ukuran. Kualitas kecocokan dan konsistensi tindak lanjut sering kali lebih berguna daripada mengirim banyak lamaran yang tidak relevan.',
        ],
      },
    ],
  },
  {
    slug: 'tips-cv-fresh-graduate-tanpa-pengalaman',
    title: 'Contoh CV Fresh Graduate Tanpa Pengalaman Kerja',
    description:
      'Contoh struktur dan isi CV fresh graduate dengan proyek, organisasi, pendidikan, dan keterampilan meski belum punya pengalaman kerja formal.',
    category: 'Fresh Graduate',
    tags: ['Fresh Graduate', 'CV Pertama', 'Proyek'],
    publishedAt: '2026-10-14',
    updatedAt: '2026-10-14',
    readTime: '6 menit baca',
    sections: [
      {
        heading: 'Pengalaman kerja bukan satu-satunya bukti kemampuan',
        paragraphs: [
          'Recruiter perlu melihat bukti bahwa kamu pernah menerapkan keterampilan, menyelesaikan tanggung jawab, dan belajar dari suatu proses. Bukti itu bisa berasal dari magang, proyek kuliah, organisasi, lomba, pelatihan, freelance, atau kegiatan relawan.',
          'Pilih pengalaman yang paling dekat dengan posisi tujuan. Satu proyek yang dijelaskan dengan jelas lebih berguna daripada daftar panjang aktivitas tanpa konteks.',
        ],
      },
      {
        heading: 'Mulai dari target posisi yang spesifik',
        paragraphs: [
          'Tentukan satu kelompok posisi sebelum menulis CV. Target yang jelas membantu kamu memilih kata kunci, proyek, mata kuliah, dan keterampilan yang benar-benar mendukung kebutuhan perusahaan.',
        ],
        bullets: [
          'Baca beberapa lowongan serupa dan catat tanggung jawab yang sering muncul.',
          'Pisahkan keterampilan yang sudah dikuasai dari keterampilan yang masih dipelajari.',
          'Jangan mengklaim alat atau kemampuan yang belum pernah kamu gunakan.',
        ],
      },
      {
        heading: 'Ubah proyek menjadi pengalaman yang terukur',
        paragraphs: [
          'Tuliskan tujuan proyek, peranmu, alat atau metode yang digunakan, dan hasil akhirnya. Jika tidak ada angka bisnis, gunakan skala yang faktual seperti jumlah data, anggota tim, durasi, fitur, atau pengguna uji.',
          'Contoh: Mengolah 1.200 baris data survei menggunakan Python dan menyusun dashboard Power BI untuk mempresentasikan tiga temuan utama kepada dosen pembimbing.',
        ],
      },
      {
        heading: 'Susun bagian CV berdasarkan kekuatanmu',
        paragraphs: [
          'Setelah identitas dan ringkasan singkat, tempatkan bagian paling relevan lebih dahulu. Untuk sebagian fresh graduate, urutan pendidikan, proyek, pengalaman organisasi, lalu keterampilan dapat bekerja lebih baik daripada memaksakan bagian pengalaman kerja yang kosong.',
        ],
      },
      {
        heading: 'Contoh ringkasan dan pengalaman proyek',
        paragraphs: [
          'Contoh ringkasan: “Fresh graduate Sistem Informasi dengan pengalaman proyek analisis data akademik menggunakan SQL dan Power BI. Terbiasa membersihkan data, menyusun dashboard, dan mempresentasikan temuan kepada tim.” Ganti bidang, alat, dan konteksnya sesuai fakta milikmu.',
          'Contoh proyek: “Membersihkan 1.200 baris data survei menggunakan Python, menyusun tiga visualisasi utama di Power BI, dan mempresentasikan temuan kepada dosen pembimbing.” Contoh ini menyebut tindakan, skala, alat, dan hasil tanpa mengarang dampak bisnis.',
        ],
      },
      {
        heading: 'Periksa relevansi dan kebenaran setiap klaim',
        paragraphs: [
          'Baca ulang CV dari sudut pandang orang yang belum mengenalmu. Pastikan setiap singkatan dijelaskan, tautan portofolio dapat dibuka, dan seluruh hasil dapat kamu ceritakan kembali saat interview.',
        ],
      },
    ],
  },
  {
    slug: 'persiapan-interview-kerja-pertama',
    title: 'Persiapan Interview Kerja Pertama: Checklist yang Perlu Dilakukan',
    description:
      'Checklist riset perusahaan, latihan jawaban, dokumen, dan tindak lanjut agar interview pertama terasa lebih terarah.',
    category: 'Interview',
    tags: ['Interview', 'Persiapan', 'Fresh Graduate'],
    publishedAt: '2026-10-14',
    updatedAt: '2026-10-14',
    readTime: '7 menit baca',
    sections: [
      {
        heading: 'Pelajari posisi dan perusahaan sebelum berlatih',
        paragraphs: [
          'Baca kembali deskripsi pekerjaan, situs resmi perusahaan, produk atau layanan utama, serta informasi publik yang relevan. Fokus pada hal yang membantu kamu memahami kebutuhan posisi, bukan menghafal seluruh sejarah perusahaan.',
        ],
      },
      {
        heading: 'Siapkan cerita dari pengalamanmu sendiri',
        paragraphs: [
          'Pilih beberapa contoh yang menunjukkan cara kamu menyelesaikan masalah, bekerja sama, menghadapi perubahan, dan belajar. Gunakan alur situasi, tugas, tindakan, dan hasil agar jawaban mudah diikuti.',
        ],
        bullets: [
          'Satu contoh kontribusi paling relevan dengan posisi.',
          'Satu contoh tantangan atau kesalahan dan cara memperbaikinya.',
          'Satu contoh kolaborasi dengan orang yang memiliki peran berbeda.',
          'Satu alasan yang jujur dan spesifik mengapa posisi tersebut menarik bagimu.',
        ],
      },
      {
        heading: 'Latihan tanpa menghafal kalimat',
        paragraphs: [
          'Latihan berguna untuk merapikan alur, bukan membuat jawaban terdengar seperti naskah. Rekam jawaban singkat, periksa apakah konteks dan kontribusimu jelas, lalu kurangi bagian yang berulang.',
        ],
      },
      {
        heading: 'Periksa kebutuhan teknis dan dokumen',
        paragraphs: [
          'Untuk interview daring, uji kamera, mikrofon, koneksi, nama akun, dan lokasi yang tenang. Untuk interview tatap muka, cek rute, waktu perjalanan, pakaian, serta dokumen yang diminta.',
        ],
      },
      {
        heading: 'Catat hasil dan tindak lanjut',
        paragraphs: [
          'Setelah interview, catat pertanyaan penting, jawaban yang perlu diperbaiki, dan jadwal tahapan berikutnya. Kirim ucapan terima kasih singkat bila sesuai dengan kebiasaan perusahaan dan kanal komunikasi yang digunakan.',
        ],
      },
    ],
  },
  {
    slug: 'cara-memilih-lowongan-kerja-yang-tepat',
    title: 'Cara Memilih Lowongan Kerja yang Tepat dan Menghindari Lamaran Asal',
    description:
      'Panduan membaca persyaratan, mengenali prioritas, memeriksa sumber, dan menilai kecocokan lowongan sebelum melamar.',
    category: 'Strategi Melamar',
    tags: ['Lowongan Kerja', 'Job Search', 'Keamanan'],
    publishedAt: '2026-10-14',
    updatedAt: '2026-10-14',
    readTime: '5 menit baca',
    sections: [
      {
        heading: 'Pisahkan persyaratan utama dan tambahan',
        paragraphs: [
          'Tidak semua poin dalam lowongan memiliki bobot yang sama. Perhatikan tanggung jawab inti, keterampilan yang berulang, tingkat pengalaman, lokasi, dan cara kerja. Persyaratan tambahan dapat menjadi nilai plus tanpa selalu menjadi alasan untuk tidak mencoba.',
        ],
      },
      {
        heading: 'Nilai kecocokan berdasarkan bukti',
        paragraphs: [
          'Bandingkan kebutuhan posisi dengan pengalaman, proyek, pendidikan, dan keterampilan yang benar-benar kamu miliki. Tandai bagian yang kuat, bagian yang dapat dijelaskan melalui pengalaman sejenis, dan kesenjangan yang memang penting.',
        ],
      },
      {
        heading: 'Periksa sumber dan identitas perusahaan',
        paragraphs: [
          'Utamakan halaman karier resmi atau platform yang dapat ditelusuri. Periksa domain email, alamat situs, profil perusahaan, dan konsistensi informasi. Waspadai permintaan pembayaran, data perbankan, atau dokumen sensitif pada tahap awal yang tidak wajar.',
        ],
        bullets: [
          'Cari lowongan yang sama di halaman resmi perusahaan bila tersedia.',
          'Jangan membayar biaya rekrutmen atau pembelian perangkat kepada pihak yang tidak terverifikasi.',
          'Hindari mengirim kata sandi, PIN, OTP, atau data finansial melalui formulir lamaran.',
        ],
      },
      {
        heading: 'Prioritaskan kualitas lamaran',
        paragraphs: [
          'Buat daftar prioritas berdasarkan kecocokan, minat, batas waktu, dan kesiapan dokumen. Menyesuaikan CV untuk beberapa lowongan yang relevan biasanya lebih berguna daripada mengirim CV yang sama ke puluhan posisi yang tidak berhubungan.',
        ],
      },
    ],
  },
  {
    slug: 'cara-mengecek-cv-ats-dan-kesalahan-umum',
    title: 'Cara Mengecek CV ATS dan Kesalahan yang Sering Ditemukan',
    description:
      'Checklist cek CV ATS untuk memeriksa struktur, teks, kata kunci, tanggal, tautan, dan kesalahan umum sebelum melamar kerja.',
    category: 'Panduan CV',
    tags: ['Cek CV ATS', 'CV ATS', 'Analisis CV'],
    featured: true,
    publishedAt: '2026-10-14',
    updatedAt: '2026-10-14',
    readTime: '8 menit baca',
    sections: [
      {
        heading: 'Pahami apa yang sebenarnya diperiksa',
        paragraphs: [
          'Mengecek CV ATS bukan berarti menebak skor dari satu sistem tertentu. Setiap perusahaan dapat memakai perangkat, konfigurasi, dan alur seleksi berbeda. Pemeriksaan yang masuk akal berfokus pada apakah informasi penting dapat diekstrak, dibaca, dan dihubungkan dengan kebutuhan posisi.',
          'Mulailah dari isi teks, urutan bagian, konsistensi tanggal, serta bukti pengalaman. Desain yang sederhana membantu, tetapi CV yang rapi tetap membutuhkan isi yang relevan dan dapat dibuktikan.',
        ],
      },
      {
        heading: 'Lakukan pemeriksaan teks sederhana',
        paragraphs: [
          'Salin teks dari PDF ke editor teks. Jika nama jabatan, perusahaan, periode, pendidikan, dan keahlian tetap terbaca dengan urutan yang wajar, dokumen memiliki dasar keterbacaan yang baik. Jika banyak karakter hilang atau kolom bercampur, sederhanakan tata letaknya.',
        ],
        bullets: [
          'Gunakan judul umum seperti Ringkasan, Pengalaman, Pendidikan, Keahlian, dan Proyek.',
          'Pastikan informasi penting bukan hanya berupa ikon atau gambar.',
          'Gunakan tanggal yang konsisten, misalnya Jan 2024–Jun 2024.',
          'Buka semua tautan dan pastikan nama file profesional.',
        ],
      },
      {
        heading: 'Bandingkan isi dengan lowongan tujuan',
        paragraphs: [
          'Tandai keterampilan dan tanggung jawab yang berulang pada deskripsi pekerjaan, lalu cari bukti yang sesuai di CV. Kata kunci sebaiknya hadir dalam konteks pengalaman, proyek, atau pendidikan—bukan hanya ditumpuk pada daftar keahlian.',
          'Jika lowongan meminta SQL, misalnya, akan lebih kuat bila salah satu poin proyek menjelaskan data yang diolah dan hasil penggunaan SQL tersebut.',
        ],
      },
      {
        heading: 'Kesalahan yang paling sering ditemukan',
        paragraphs: [
          'Kesalahan umum bukan hanya format rumit. Banyak CV sulit dinilai karena target perannya kabur, deskripsi pengalaman terlalu umum, keterampilan tidak memiliki bukti, atau klaim hasil tidak disertai konteks.',
        ],
        bullets: [
          'Ringkasan penuh kata sifat tetapi tidak menunjukkan bidang dan kekuatan utama.',
          'Poin pengalaman hanya menyalin tugas tanpa menjelaskan kontribusi.',
          'Kata kunci dimasukkan secara berlebihan atau tidak sesuai pengalaman.',
          'Informasi kontak, periode, atau tautan tidak konsisten.',
          'Tabel, kolom, header, atau footer membuat urutan teks berantakan.',
        ],
      },
      {
        heading: 'Gunakan hasil analisis sebagai bahan tinjauan',
        paragraphs: [
          'Analisis CV Langkah Karier mengevaluasi bagian CV, merangkum temuan, dan mengurutkan rekomendasi perbaikan. Skornya bukan skor resmi ATS perusahaan dan tidak menjamin hasil rekrutmen. Gunakan laporan untuk menemukan bagian yang perlu ditinjau, lalu cocokkan kembali dengan fakta dan lowongan tujuan.',
        ],
      },
    ],
  },
  {
    slug: 'cara-menulis-pengalaman-magang-di-cv',
    title: 'Cara Menulis Pengalaman Magang di CV',
    description:
      'Panduan menulis pengalaman magang dengan konteks, tindakan, alat, dan hasil agar kontribusimu mudah dipahami recruiter.',
    category: 'Penulisan CV',
    tags: ['Pengalaman Magang di CV', 'Magang', 'Fresh Graduate'],
    publishedAt: '2026-10-14',
    updatedAt: '2026-10-14',
    readTime: '7 menit baca',
    sections: [
      {
        heading: 'Tulis identitas magang secara lengkap',
        paragraphs: [
          'Cantumkan nama peran, perusahaan, lokasi atau cara kerja bila relevan, dan periode magang. Gunakan nama posisi yang benar-benar diberikan perusahaan. Jika judulnya terlalu internal, tambahkan penjelasan singkat tanpa menaikkan level tanggung jawabmu.',
        ],
      },
      {
        heading: 'Pilih kontribusi, bukan daftar seluruh tugas',
        paragraphs: [
          'Pilih tiga sampai lima poin yang paling relevan dengan posisi tujuan. Mulai dari tindakan yang kamu lakukan, jelaskan konteks atau alatnya, lalu sebutkan hasil faktual. Hindari kalimat “membantu tim” tanpa menjelaskan bantuan yang dimaksud.',
        ],
        bullets: [
          'Apa pekerjaan yang benar-benar kamu kerjakan?',
          'Siapa atau proses apa yang menggunakan hasilnya?',
          'Alat, metode, atau standar apa yang digunakan?',
          'Apa hasil atau skala yang dapat diverifikasi?',
        ],
      },
      {
        heading: 'Contoh sebelum dan sesudah diperbaiki',
        paragraphs: [
          'Kurang jelas: “Membantu membuat laporan dan dashboard.” Kalimat ini belum menunjukkan lingkup, alat, atau hasil.',
          'Lebih kuat: “Membersihkan data laporan bulanan dari tiga unit kerja dan memperbarui dashboard Power BI yang digunakan tim untuk memantau penyelesaian tindak lanjut.” Gunakan angka dan alat hanya jika sesuai pengalamanmu.',
        ],
      },
      {
        heading: 'Jika hasilnya tidak berupa angka',
        paragraphs: [
          'Gunakan bukti lain seperti jumlah dokumen, frekuensi pekerjaan, cakupan tim, ketepatan waktu, standar yang dipakai, atau proses yang berhasil diselesaikan. Nilai sebuah pengalaman tidak harus selalu dinyatakan dengan persentase.',
        ],
      },
      {
        heading: 'Hubungkan dengan posisi tujuan',
        paragraphs: [
          'Urutkan poin paling relevan di atas dan gunakan istilah yang memang sama dengan bidang tujuan. Untuk posisi data, tonjolkan pengolahan dan pelaporan data; untuk operasional, jelaskan koordinasi dan perbaikan proses. Jangan mengubah fakta hanya untuk mengejar kata kunci.',
        ],
      },
    ],
  },
  {
    slug: 'contoh-deskripsi-pengalaman-organisasi-cv',
    title: 'Contoh Deskripsi Pengalaman Organisasi untuk CV',
    description:
      'Contoh praktis mengubah jabatan dan kegiatan organisasi menjadi deskripsi kontribusi yang relevan, ringkas, dan dapat dibuktikan.',
    category: 'Penulisan CV',
    tags: ['Pengalaman Organisasi CV', 'Organisasi', 'Fresh Graduate'],
    publishedAt: '2026-10-14',
    updatedAt: '2026-10-14',
    readTime: '7 menit baca',
    sections: [
      {
        heading: 'Kapan pengalaman organisasi perlu dimasukkan?',
        paragraphs: [
          'Masukkan pengalaman organisasi jika menunjukkan keterampilan yang relevan atau mengisi bukti pengalaman ketika riwayat kerja masih terbatas. Prioritaskan peran dengan tanggung jawab jelas dan hasil yang dapat kamu jelaskan saat interview.',
        ],
      },
      {
        heading: 'Gunakan struktur peran, tindakan, dan hasil',
        paragraphs: [
          'Tuliskan jabatan, nama organisasi, dan periode. Pada poin deskripsi, jelaskan tindakanmu, pihak yang terlibat, skala kegiatan, serta hasil yang benar-benar terjadi. Jabatan tanpa kontribusi tidak cukup menjelaskan kemampuan.',
        ],
      },
      {
        heading: 'Contoh untuk divisi acara dan operasional',
        paragraphs: [
          '“Mengoordinasikan jadwal dan kebutuhan teknis seminar karier untuk 180 peserta bersama tim beranggotakan delapan orang.”',
          '“Menyusun checklist operasional dan pembagian tugas panitia sehingga seluruh sesi acara berjalan sesuai jadwal.” Kedua contoh menjelaskan lingkup dan kontribusi tanpa klaim yang tidak terukur.',
        ],
      },
      {
        heading: 'Contoh untuk divisi publikasi dan kemitraan',
        paragraphs: [
          '“Menyusun kalender konten dan mengoordinasikan publikasi 12 materi promosi melalui Instagram selama periode pendaftaran.”',
          '“Menghubungi 15 calon mitra menggunakan proposal kerja sama dan mencatat status tindak lanjut untuk membantu tim memprioritaskan komunikasi.” Sesuaikan angka dengan catatan yang dapat diverifikasi.',
        ],
      },
      {
        heading: 'Pilih kata yang proporsional dengan peranmu',
        paragraphs: [
          'Gunakan “memimpin” bila kamu benar-benar bertanggung jawab atas keputusan atau tim; gunakan “mengoordinasikan”, “menyusun”, “mengolah”, atau “mendukung” bila itu lebih akurat. Deskripsi yang jujur dan spesifik lebih kuat daripada jabatan yang dibesar-besarkan.',
        ],
      },
    ],
  },
  {
    slug: 'perbedaan-cv-ats-dan-cv-kreatif',
    title: 'Perbedaan CV ATS dan CV Kreatif: Kapan Harus Menggunakannya?',
    description:
      'Bandingkan tujuan, struktur, desain, keterbacaan, dan penggunaan CV ATS dengan CV kreatif agar format sesuai jalur lamaran.',
    category: 'Panduan CV',
    tags: ['CV ATS vs CV Kreatif', 'Format CV', 'Portfolio'],
    publishedAt: '2026-10-14',
    updatedAt: '2026-10-14',
    readTime: '7 menit baca',
    sections: [
      {
        heading: 'Perbedaannya terletak pada tujuan komunikasi',
        paragraphs: [
          'CV ATS mengutamakan struktur teks yang konsisten agar informasi mudah dibaca sistem dan recruiter. CV kreatif memberi ruang lebih besar untuk menunjukkan identitas visual, tetapi tetap harus mudah dipindai dan tidak mengorbankan isi.',
        ],
      },
      {
        heading: 'Ciri CV yang lebih ramah ATS',
        paragraphs: [
          'Format ramah ATS biasanya memakai judul bagian umum, hierarki sederhana, teks yang dapat disalin, serta urutan pengalaman yang jelas. Informasi penting tidak bergantung pada ikon, grafik, atau elemen visual yang sulit dipahami tanpa konteks.',
        ],
        bullets: [
          'Cocok untuk portal lamaran dan perusahaan dengan proses seleksi terstruktur.',
          'Memudahkan pembuatan beberapa versi berdasarkan target posisi.',
          'Menempatkan pengalaman, kata kunci, dan bukti kontribusi sebagai fokus utama.',
        ],
      },
      {
        heading: 'Kapan CV kreatif dapat digunakan?',
        paragraphs: [
          'CV kreatif dapat membantu pada peran visual seperti desain, ilustrasi, atau branding, terutama ketika dikirim langsung kepada pembaca manusia. Namun, portofolio biasanya menjadi tempat yang lebih tepat untuk menunjukkan kedalaman karya daripada memenuhi CV dengan dekorasi.',
        ],
      },
      {
        heading: 'Gunakan dua versi bila jalur lamaran berbeda',
        paragraphs: [
          'Kamu dapat menyimpan versi ATS untuk portal lamaran dan versi visual untuk jaringan profesional atau kebutuhan kreatif tertentu. Isi faktualnya harus tetap konsisten; yang berubah adalah penyajian dan prioritas informasi.',
        ],
      },
      {
        heading: 'Checklist memilih format',
        paragraphs: [
          'Periksa bagaimana CV akan dikirim, karakter posisi, instruksi perusahaan, dan keberadaan portofolio. Jika ragu, pilih struktur sederhana dan tautkan portofolio terpisah. Setelah itu, uji apakah teks utama tetap dapat dibaca dalam urutan yang benar.',
        ],
      },
    ],
  },
]

export function getCareerGuide(slug: string) {
  return careerGuides.find((guide) => guide.slug === slug)
}
