import { Resend } from 'resend'

function getResendClient(): Resend {
  const apiKey = process.env.RESEND_API_KEY?.trim()

  if (!apiKey) {
    throw new Error('RESEND_API_KEY belum dikonfigurasi')
  }

  return new Resend(apiKey)
}

function getMailFrom(): string {
  const from = process.env.MAIL_FROM?.trim()

  if (!from) {
    throw new Error('MAIL_FROM belum dikonfigurasi')
  }

  return from
}

interface AppUrlOptions {
  appUrl?: string
  publicAppUrl?: string
  nodeEnv?: string
}

function parseHttpUrl(value?: string): URL | null {
  if (!value?.trim()) return null

  try {
    const parsed = new URL(value.trim())

    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return null
    }

    return parsed
  } catch {
    return null
  }
}

function isLocalHostname(hostname: string): boolean {
  return ['localhost', '127.0.0.1', '::1'].includes(
    hostname.toLowerCase(),
  )
}

export function resolveAppUrl(options: AppUrlOptions = {}): string {
  const nodeEnv = options.nodeEnv ?? process.env.NODE_ENV
  const candidates = [
    options.appUrl ?? process.env.APP_URL,
    options.publicAppUrl ?? process.env.NEXT_PUBLIC_APP_URL,
  ]
    .map(parseHttpUrl)
    .filter((url): url is URL => url !== null)

  const selected =
    nodeEnv === 'production'
      ? candidates.find(
          (url) =>
            url.protocol === 'https:' &&
            !isLocalHostname(url.hostname),
        )
      : candidates[0]

  if (!selected) {
    throw new Error(
      nodeEnv === 'production'
        ? 'APP_URL atau NEXT_PUBLIC_APP_URL production harus menggunakan HTTPS dan tidak boleh localhost'
        : 'APP_URL atau NEXT_PUBLIC_APP_URL belum dikonfigurasi dengan benar',
    )
  }

  selected.search = ''
  selected.hash = ''

  return selected.toString().replace(/\/$/, '')
}

export async function sendVerificationEmail(
  email: string,
  token: string,
): Promise<void> {
  const resend = getResendClient()
  const from = getMailFrom()
  const appUrl = resolveAppUrl()

  const verificationUrl =
    `${appUrl}/auth/verify?token=${encodeURIComponent(token)}`

  const { error } = await resend.emails.send({
    from,
    to: email,
    subject: 'Verifikasi email — Langkah Karier',
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6;">
        <h2>Verifikasi email kamu</h2>
        <p>
          Terima kasih sudah membuat akun Langkah Karier.
        </p>
        <p>
          Klik tombol berikut untuk memverifikasi email:
        </p>
        <p>
          <a
            href="${verificationUrl}"
            style="
              display:inline-block;
              padding:12px 18px;
              background:#16325B;
              color:#ffffff;
              text-decoration:none;
              border-radius:8px;
            "
          >
            Verifikasi Email
          </a>
        </p>
        <p>
          Link ini hanya dapat digunakan sesuai masa berlaku token.
        </p>
      </div>
    `,
  })

  if (error) {
    throw new Error(
      `Gagal mengirim email verifikasi: ${error.message}`,
    )
  }
}

export async function sendPasswordResetEmail(
  email: string,
  token: string,
): Promise<void> {
  const resend = getResendClient()
  const from = getMailFrom()
  const appUrl = resolveAppUrl()

  const resetUrl =
    `${appUrl}/auth/reset-password?token=${encodeURIComponent(token)}`

  const { error } = await resend.emails.send({
    from,
    to: email,
    subject: 'Reset password — Langkah Karier',
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6;">
        <h2>Reset password</h2>
        <p>
          Kami menerima permintaan untuk membuat password baru
          untuk akun Langkah Karier kamu.
        </p>

        <p>
          Klik tombol berikut untuk membuat password baru:
        </p>

        <p>
          <a
            href="${resetUrl}"
            style="
              display:inline-block;
              padding:12px 18px;
              background:#16325B;
              color:#ffffff;
              text-decoration:none;
              border-radius:8px;
            "
          >
            Buat Password Baru
          </a>
        </p>

        <p>
          Link ini berlaku selama 1 jam dan hanya dapat digunakan sekali.
        </p>

        <p>
          Jika kamu tidak meminta reset password, abaikan email ini.
        </p>
      </div>
    `,
  })

  if (error) {
    throw new Error(
      `Gagal mengirim email reset password: ${error.message}`,
    )
  }
}

export async function sendEmailChangeVerificationEmail(
  newEmail: string,
  token: string,
): Promise<void> {
  const resend = getResendClient()
  const from = getMailFrom()
  const appUrl = resolveAppUrl()
  const verificationUrl =
    `${appUrl}/auth/verify-email-change?token=${encodeURIComponent(token)}`

  const { error } = await resend.emails.send({
    from,
    to: newEmail,
    subject: 'Konfirmasi email baru — Langkah Karier',
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color:#16325B;">
        <h2>Konfirmasi email baru kamu</h2>
        <p>
          Ada permintaan untuk menggunakan alamat ini sebagai email akun
          Langkah Karier.
        </p>
        <p>
          <a
            href="${verificationUrl}"
            style="display:inline-block;padding:12px 18px;background:#1769e8;color:#ffffff;text-decoration:none;border-radius:8px;"
          >
            Konfirmasi Email Baru
          </a>
        </p>
        <p>Link ini berlaku selama 1 jam dan hanya dapat digunakan sekali.</p>
        <p>
          Email lama tetap aktif sampai konfirmasi ini berhasil. Jika kamu
          tidak meminta perubahan email, abaikan pesan ini.
        </p>
      </div>
    `,
  })

  if (error) {
    throw new Error(
      `Gagal mengirim konfirmasi email baru: ${error.message}`,
    )
  }
}

export async function sendAccountDeletionEmail(
  email: string,
  token: string,
): Promise<void> {
  const resend = getResendClient()
  const from = getMailFrom()
  const appUrl = resolveAppUrl()
  const confirmUrl =
    `${appUrl}/auth/hapus-akun?token=${encodeURIComponent(token)}`

  const { error } = await resend.emails.send({
    from,
    to: email,
    subject: 'Konfirmasi hapus akun — Langkah Karier',
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color:#16325B;">
        <h2>Konfirmasi penghapusan akun</h2>
        <p>
          Kami menerima permintaan untuk menghapus akun Langkah Karier kamu
          secara permanen.
        </p>
        <p>
          Jika kamu benar-benar ingin melanjutkan, buka halaman konfirmasi melalui
          tombol di bawah ini. Sisa kredit, status Langkah Go, laporan analisis,
          CV Builder, dan tracker lamaran akan dihapus dan tidak dapat dibatalkan.
        </p>
        <p>
          <a
            href="${confirmUrl}"
            style="
              display:inline-block;
              padding:12px 18px;
              background:#dc2626;
              color:#ffffff;
              text-decoration:none;
              border-radius:8px;
            "
          >
            Konfirmasi Hapus Akun
          </a>
        </p>
        <p>
          Link ini berlaku selama 30 menit dan hanya dapat digunakan sekali.
        </p>
        <p>
          Jika kamu tidak meminta penghapusan akun, abaikan email ini — akunmu
          tetap aman dan tidak ada data yang diubah.
        </p>
      </div>
    `,
  })

  if (error) {
    throw new Error(
      `Gagal mengirim email konfirmasi hapus akun: ${error.message}`,
    )
  }
}
