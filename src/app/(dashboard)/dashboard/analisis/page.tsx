import { redirect } from 'next/navigation'

// Alias lama: halaman utama Analisis CV ada di /dashboard/riwayat.
export default function AnalysisDashboardPage() {
  redirect('/dashboard/riwayat')
}
