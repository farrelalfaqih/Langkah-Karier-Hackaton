import { CheckCircle2, CircleAlert } from 'lucide-react'

const scoreTone = (score: number) => {
  if (score >= 80) return 'text-emerald-700 bg-emerald-50 border-emerald-200'
  if (score >= 70) return 'text-amber-700 bg-amber-50 border-amber-200'
  return 'text-orange-700 bg-orange-50 border-orange-200'
}

export function AnalysisReportExample() {
  const sections = [
    {
      title: 'Ringkasan profil',
      score: 72,
      finding: 'Target posisi sudah jelas, tetapi nilai profesional kandidat belum didukung bukti hasil.',
      recommendation: 'Tambahkan 1–2 pencapaian terukur yang relevan dengan posisi tujuan.',
    },
    {
      title: 'Pengalaman dan proyek',
      score: 78,
      finding: 'Tanggung jawab mudah dipahami, tetapi dampak pekerjaan belum konsisten dijelaskan.',
      recommendation: 'Ubah poin tugas menjadi aksi, konteks, dan hasil yang dapat diverifikasi.',
    },
    {
      title: 'Keahlian',
      score: 66,
      finding: 'Keahlian utama tercantum, tetapi sebagian belum memiliki bukti pada pengalaman atau proyek.',
      recommendation: 'Hubungkan keahlian prioritas dengan proyek, sertifikasi, atau hasil pekerjaan.',
    },
  ]

  return (
    <section className="bg-[color:var(--hx-f6f9fe)] px-6 py-18 lg:px-12 lg:py-24" aria-labelledby="contoh-laporan-title">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div className="max-w-3xl">
            <p className="text-sm font-bold uppercase tracking-[.16em] text-brand-600">Contoh hasil analisis CV AI</p>
            <h2 id="contoh-laporan-title" className="mt-3 text-3xl font-extrabold tracking-[-.025em] sm:text-4xl">
              Lihat apa yang dinilai, bukan hanya angka akhirnya
            </h2>
            <p className="mt-4 leading-7 text-slate-600">
              Contoh anonim berikut mengikuti struktur laporan yang benar-benar digunakan Langkah Karier. Data kandidat dan isinya merupakan data demonstrasi, bukan laporan pengguna atau janji kelulusan rekrutmen.
            </p>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-white px-6 py-5 text-center shadow-sm">
            <p className="text-xs font-bold uppercase tracking-[.12em] text-slate-500">Skor keseluruhan</p>
            <p className="mt-1 text-4xl font-extrabold text-amber-600">72<span className="text-lg text-slate-400">/100</span></p>
            <p className="mt-1 text-sm font-semibold text-slate-600">Kategori: Good</p>
          </div>
        </div>

        <div className="mt-9 grid gap-5 lg:grid-cols-3">
          {sections.map((section) => (
            <article key={section.title} className="rounded-3xl border border-[color:var(--hx-dce8f8)] bg-white p-6 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <h3 className="text-xl font-extrabold">{section.title}</h3>
                <span className={`rounded-xl border px-3 py-1.5 text-sm font-extrabold ${scoreTone(section.score)}`}>{section.score}/100</span>
              </div>
              <div className="mt-5 flex gap-3">
                <CircleAlert className="mt-1 h-5 w-5 shrink-0 text-amber-600" />
                <div><p className="font-bold">Temuan</p><p className="mt-1 leading-6 text-slate-600">{section.finding}</p></div>
              </div>
              <div className="mt-4 flex gap-3">
                <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-emerald-600" />
                <div><p className="font-bold">Rekomendasi</p><p className="mt-1 leading-6 text-slate-600">{section.recommendation}</p></div>
              </div>
            </article>
          ))}
        </div>

        <div className="mt-6 grid gap-4 rounded-3xl border border-[color:var(--hx-dce8f8)] bg-white p-6 md:grid-cols-3">
          <div><p className="font-bold">Cara skor dihitung</p><p className="mt-2 text-sm leading-6 text-slate-600">Skor keseluruhan diringkas dari nilai bagian CV yang tersedia, lalu prioritas perbaikan diurutkan dari area terlemah.</p></div>
          <div><p className="font-bold">Yang dievaluasi AI</p><p className="mt-2 text-sm leading-6 text-slate-600">Kejelasan isi, relevansi terhadap target posisi, bukti pengalaman, kelengkapan bagian, serta keterbacaan struktur.</p></div>
          <div><p className="font-bold">Batas interpretasi</p><p className="mt-2 text-sm leading-6 text-slate-600">Skor bukan hasil resmi ATS perusahaan, bukan peluang pasti diterima, dan tetap perlu ditinjau dengan konteks lowongan.</p></div>
        </div>
      </div>
    </section>
  )
}

export function ResumeBuilderExample() {
  return (
    <section className="bg-[color:var(--hx-f6f9fe)] px-6 py-18 lg:px-12 lg:py-24" aria-labelledby="preview-cv-title">
      <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[.92fr_1.08fr] lg:items-center">
        <div>
          <p className="text-sm font-bold uppercase tracking-[.16em] text-brand-600">Preview template CV ATS</p>
          <h2 id="preview-cv-title" className="mt-3 text-3xl font-extrabold tracking-[-.025em] sm:text-4xl">Mulai dari contoh yang sudah terisi</h2>
          <p className="mt-4 leading-7 text-slate-600">Preview menampilkan susunan data contoh agar kamu dapat menilai hierarki, keterbacaan, dan kebutuhan isi sebelum memilih template.</p>
          <ul className="mt-6 grid gap-3 text-slate-700 sm:grid-cols-2">
            {['Ringkasan profesional', 'Pengalaman dan proyek', 'Pendidikan', 'Keahlian dan bahasa', 'Organisasi dan sertifikasi', 'LinkedIn, GitHub, portofolio'].map((item) => (
              <li key={item} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />{item}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-[2rem] border border-[color:var(--hx-dce8f8)] bg-white p-5 shadow-xl shadow-blue-100/60 sm:p-8">
          <div className="mx-auto max-w-xl border border-slate-200 bg-white p-7 shadow-sm">
            <div className="flex items-start justify-between border-b border-slate-200 pb-5">
              <div><p className="text-2xl font-extrabold">Andi Pratama</p><p className="mt-1 font-semibold text-brand-600">Junior Data Analyst</p></div>
              <div className="text-right text-xs leading-5 text-slate-500">Jakarta, Indonesia<br />andi@email.com</div>
            </div>
            <div className="mt-5 space-y-5 text-xs leading-5 text-slate-600">
              <div><p className="font-extrabold uppercase tracking-[.12em] text-[color:var(--hx-091b4a)]">Ringkasan</p><p className="mt-1">Fresh graduate yang membangun dashboard pelaporan dan mengolah data proyek akademik menggunakan SQL dan Power BI.</p></div>
              <div><p className="font-extrabold uppercase tracking-[.12em] text-[color:var(--hx-091b4a)]">Proyek</p><p className="mt-1 font-bold">Dashboard Kinerja Penjualan</p><ul className="list-disc pl-4"><li>Membersihkan dan merangkum data transaksi untuk laporan bulanan.</li><li>Menyusun visualisasi metrik utama untuk evaluasi tim.</li></ul></div>
              <div><p className="font-extrabold uppercase tracking-[.12em] text-[color:var(--hx-091b4a)]">Keahlian</p><p className="mt-1">SQL · Power BI · Excel · Analisis Data</p></div>
            </div>
          </div>
          <p className="mt-4 text-center text-xs font-medium text-slate-500">Preview format dengan data contoh—bukan CV pengguna.</p>
        </div>
      </div>
    </section>
  )
}

export function ApplicationTrackerExample() {
  const stages = [
    { name: 'Applied', value: 7, tone: 'bg-blue-100 text-blue-700' },
    { name: 'Screening', value: 3, tone: 'bg-violet-100 text-violet-700' },
    { name: 'Interview', value: 2, tone: 'bg-amber-100 text-amber-700' },
    { name: 'Offer', value: 1, tone: 'bg-emerald-100 text-emerald-700' },
  ]
  return (
    <section className="bg-[color:var(--hx-f6f9fe)] px-6 py-18 lg:px-12 lg:py-24" aria-labelledby="contoh-tracker-title">
      <div className="mx-auto max-w-6xl">
        <div className="max-w-3xl">
          <p className="text-sm font-bold uppercase tracking-[.16em] text-brand-600">Contoh dashboard tracker lamaran</p>
          <h2 id="contoh-tracker-title" className="mt-3 text-3xl font-extrabold tracking-[-.025em] sm:text-4xl">Satu tampilan untuk melihat tahap dan tindak lanjut</h2>
          <p className="mt-4 leading-7 text-slate-600">Data contoh di bawah memperlihatkan cara tracker mengelompokkan lamaran. Informasi asli hanya tersedia di dashboard privat pemilik akun.</p>
        </div>
        <div className="mt-9 rounded-[2rem] border border-[color:var(--hx-dce8f8)] bg-white p-5 shadow-sm sm:p-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {stages.map((stage) => <div key={stage.name} className="rounded-2xl border border-slate-200 p-5"><span className={`rounded-full px-3 py-1 text-xs font-bold ${stage.tone}`}>{stage.name}</span><p className="mt-4 text-3xl font-extrabold">{stage.value}</p><p className="text-sm text-slate-500">lamaran</p></div>)}
          </div>
          <div className="mt-6 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-[.1em] text-slate-500"><tr><th className="px-3 py-3">Posisi</th><th className="px-3 py-3">Perusahaan</th><th className="px-3 py-3">Tahap</th><th className="px-3 py-3">Tindak lanjut</th></tr></thead>
              <tbody className="divide-y divide-slate-100"><tr><td className="px-3 py-4 font-bold">Data Analyst</td><td className="px-3 py-4">Perusahaan Contoh</td><td className="px-3 py-4">Interview</td><td className="px-3 py-4">Persiapkan studi kasus</td></tr><tr><td className="px-3 py-4 font-bold">Business Intelligence Intern</td><td className="px-3 py-4">Startup Contoh</td><td className="px-3 py-4">Screening</td><td className="px-3 py-4">Tunggu pembaruan</td></tr></tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  )
}
