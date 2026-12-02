import type { Metadata } from 'next'

import ConfirmDeleteAccountForm from './ConfirmDeleteAccountForm'

export const metadata: Metadata = {
  title: 'Konfirmasi Hapus Akun — Langkah Karier',
}

type HapusAkunPageProps = {
  searchParams: Promise<{
    token?: string
  }>
}

export default async function HapusAkunPage({
  searchParams,
}: HapusAkunPageProps) {
  const { token = '' } = await searchParams

  return <ConfirmDeleteAccountForm token={token} />
}
