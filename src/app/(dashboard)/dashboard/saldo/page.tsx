import type { Metadata } from 'next'
import { desc, eq } from 'drizzle-orm'
import { ArrowRightIcon, PackageCheckIcon } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { ShoppingCartIcon, SparklesIcon, WalletCardsIcon } from '@/components/ui/theme-icons'
import { CalendarDaysIcon, CheckCircle2Icon, CoinsIcon, CreditCardIcon, GiftIcon } from '@/components/ui/illustrated-icons'

import { DashboardHero } from '@/components/dashboard/DashboardHero'

import { db } from '@/db'
import { campaignRewardClaims } from '@/db/schema/wallet'
import { isAdminEmail, requireUser } from '@/features/auth/server'
import { getResumeAiPassSummary } from '@/features/resume-builder/services/resume-ai-pass.service'
import { CustomCreditCheckoutForm } from '@/features/wallet/components/CustomCreditCheckoutForm'
import { PaymentOrderStatusButton } from '@/features/wallet/components/PaymentOrderStatusButton'
import { PaymentReturnSync } from '@/features/wallet/components/PaymentReturnSync'
import { ProductCheckoutButton } from '@/features/wallet/components/ProductCheckoutButton'
import { ShareCampaignClaim } from '@/features/wallet/components/ShareCampaignClaim'
import { VoucherRedeemForm } from '@/features/wallet/components/VoucherRedeemForm'
import {
  getAnalysisCreditsPerReport,
  getAnalysisCreditUnitPrice,
  getMonetizationProducts,
  getResumeAiLimitedDailyLimit,
  getResumeAiPassDailyLimit,
  getShareCampaignRewardCredits,
} from '@/features/wallet/lib/config'
import {
  GO_PLANS,
  pricePerDay,
  resolveGoPlanPrice,
  savingsVsMonthlyPlan,
} from '@/features/wallet/lib/go-plans'
import { getCreditSummary } from '@/features/wallet/services/wallet.service'
import { isPaymentLinkExpired } from '@/features/wallet/lib/payment-link-status'

export const metadata: Metadata = { title: 'Paket & Kredit — Langkah Karier' }

const rupiah = (value: number) => new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0,
}).format(value)

const date = (value: Date | string) => new Intl.DateTimeFormat('id-ID', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta',
}).format(new Date(value))

function orderStatus(status: string) {
  const labels: Record<string, { label: string; className: string }> = {
    fulfilled: { label: 'Berhasil', className: 'bg-emerald-50 text-emerald-700' },
    paid: { label: 'Dibayar', className: 'bg-blue-50 text-blue-700' },
    pending: { label: 'Menunggu', className: 'bg-amber-50 text-amber-700' },
    expired: { label: 'Kedaluwarsa', className: 'bg-slate-100 text-slate-600' },
    failed: { label: 'Gagal', className: 'bg-red-50 text-red-700' },
    refunded: { label: 'Dikembalikan', className: 'bg-violet-50 text-violet-700' },
  }
  return labels[status] ?? { label: status, className: 'bg-slate-100 text-slate-600' }
}

export default async function PackageCreditPage({ searchParams }: {
  searchParams: Promise<{ payment?: string; order_id?: string }>
}) {
  const user = await requireUser('/dashboard/saldo')
  const query = await searchParams
  const [creditSummary, pass, latestClaim] = await Promise.all([
    getCreditSummary(user.id),
    getResumeAiPassSummary(user.id),
    db.select({
      status: campaignRewardClaims.status,
      rewardQuantity: campaignRewardClaims.rewardQuantity,
      rejectionReason: campaignRewardClaims.rejectionReason,
      createdAt: campaignRewardClaims.createdAt,
    }).from(campaignRewardClaims).where(eq(campaignRewardClaims.userId, user.id))
      .orderBy(desc(campaignRewardClaims.createdAt)).limit(1).then((rows) => rows[0] ?? null),
  ])
  const now = new Date()
  const products = getMonetizationProducts(now)
  const dailyLimit = getResumeAiPassDailyLimit()
  const limitedDailyLimit = getResumeAiLimitedDailyLimit()
  const creditsPerReport = getAnalysisCreditsPerReport()
  const unitPrice = getAnalysisCreditUnitPrice()
  const expiringGrant = creditSummary.grants.find((grant) => grant.expiresAt)
  const sandboxCheckoutRestricted = process.env.DUITKU_SANDBOX === 'true'
    && process.env.NODE_ENV === 'production'
    && !isAdminEmail(user.email)

  return (
    <div className="mx-auto max-w-[1660px] space-y-4">
      <PaymentReturnSync orderId={query.payment === 'return' ? query.order_id ?? null : null} />

      {sandboxCheckoutRestricted && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Pembayaran nyata belum aktif. Pembelian paket dan kredit tersedia setelah Duitku Production diaktifkan.
        </p>
      )}

      <DashboardHero
        eyebrowIcon={<WalletCardsIcon className="h-4 w-4 shrink-0" aria-hidden="true" />}
        eyebrow="Paket & Kredit Langkah Karier"
        title={<>Satu paket untuk membuat CV,<br className="hidden sm:block" /> kredit untuk menganalisisnya.</>}
        description="Tidak ada saldo Rupiah yang mengendap. Pilih paket AI Builder atau tambahkan Kredit sesuai kebutuhan."
        quote="CV lebih baik, peluang lebih besar untuk karier impianmu!"
        illustration={{ src: '/images/illustrations/career-credits-soft.webp', alt: '', width: 768, height: 640 }}
      />

      <section className="grid gap-4 lg:grid-cols-[.9fr_1.1fr]">
        <article className="relative overflow-hidden rounded-[20px] bg-gradient-to-br from-[color:var(--hx-0864ee)] via-[color:var(--hx-1474f4)] to-[color:var(--hx-3b97ff)] p-5 text-white shadow-[0_16px_40px_rgba(27,101,223,.2)]">
          <div className="pointer-events-none absolute -bottom-20 right-8 h-52 w-52 rounded-full border-[28px] border-white/10" />
          <div className="relative z-10 flex items-start justify-between gap-4">
            <div className="flex items-start gap-4"><span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15"><CoinsIcon className="h-7 w-7" /></span><div><p className="text-sm font-semibold text-white/85">Kredit tersedia</p><p className="mt-1 text-5xl font-extrabold leading-none">{creditSummary.totalCredits}<span className="ml-2 text-base">Kredit</span></p><p className="mt-3 max-w-md text-xs leading-5 text-white/85">1 Analisis CV memakai {creditsPerReport} Kredit. Jika AI gagal, seluruh Kredit otomatis dikembalikan.</p></div></div>
            <a href="#riwayat-pembayaran" className="hidden shrink-0 items-center gap-2 rounded-full bg-white px-4 py-2 text-[11px] font-semibold text-brand-700 hover:bg-blue-50 sm:inline-flex">Lihat riwayat <ArrowRightIcon className="h-4 w-4" /></a>
          </div>
          <div className="relative z-10 mt-5 grid gap-3 sm:grid-cols-2">
            <div className="flex items-center gap-3 rounded-2xl bg-white/12 p-4"><CreditCardIcon className="h-5 w-5" /><div><p className="text-[10px] text-white/75">Grant aktif</p><p className="mt-1 text-xl font-bold">{creditSummary.grants.length}</p></div></div>
            <div className="flex items-center gap-3 rounded-2xl bg-white/12 p-4"><CalendarDaysIcon className="h-5 w-5" /><div><p className="text-[10px] text-white/75">Kedaluwarsa terdekat</p><p className="mt-1 text-xs font-bold">{expiringGrant?.expiresAt ? date(expiringGrant.expiresAt) : 'Tidak ada'}</p></div></div>
          </div>
        </article>

        <article className="rounded-[20px] border border-[color:var(--hx-dce7f6)] bg-white p-5 shadow-[0_8px_24px_rgba(27,75,145,.035)]">
          <div className="flex items-start gap-3"><span className="icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-brand-600"><PackageCheckIcon className="icon-art h-5 w-5" /></span><div><h2 className="text-lg font-extrabold text-[color:var(--hx-091b4a)]">Tambah Kredit</h2><p className="mt-1 text-xs text-[color:var(--hx-607ca7)]">Kredit pembelian berlaku 12 bulan dan dipakai otomatis berdasarkan masa berlaku terdekat.</p><div className="mt-1 flex items-center gap-1.5"><span className="text-xs text-[color:var(--hx-8a9ab0)] line-through">{rupiah(unitPrice * 2)}</span><span className="text-xs font-bold text-[color:var(--hx-091b4a)]">{rupiah(unitPrice)} = 1 Kredit</span><span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">Hemat 50%</span></div></div></div>
          {!sandboxCheckoutRestricted && <CustomCreditCheckoutForm unitPrice={unitPrice} />}
        </article>
      </section>

      <section id="paket-langkah-go" className="scroll-mt-24 rounded-[20px] border border-[color:var(--hx-dce7f6)] bg-white p-5 shadow-[0_8px_28px_rgba(27,75,145,.05)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-xs font-bold text-brand-600"><SparklesIcon className="h-4 w-4" />Paket Langkah Go</p>
            <h2 className="mt-1.5 text-2xl font-extrabold text-[color:var(--hx-091b4a)]">Pilih durasi akses penuh AI Builder &amp; Tryout Premium</h2>
            <p className="mt-1 text-xs leading-5 text-[color:var(--hx-647893)]">Fitur AI Builder &amp; Tryout Premium sama di semua durasi — pilih periode belajar yang sesuai dan tidak diperpanjang otomatis.</p>
          </div>
          {pass.hasPackage && <span className="rounded-full bg-emerald-100 px-3 py-1 text-[10px] font-bold text-emerald-700">Paket Aktif</span>}
        </div>

        {pass.hasPackage && (
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-800">
            <CalendarDaysIcon className="h-6 w-6 shrink-0 text-emerald-600" />
            <div>
              <p className="text-xs font-bold">Paket aktif sampai {pass.validUntil ? date(pass.validUntil) : '-'}</p>
              <p className="mt-1 text-[11px]">
                {pass.mode === 'limited'
                  ? `Mode terbatas · ${pass.remainingToday} dari ${pass.limitedDailyLimit} proses AI tersisa hari ini.`
                  : `Mode normal · ${pass.remainingGenerations} dari ${pass.maxGenerations} proses tersisa.`}{' '}
                Pembelian durasi baru menambah masa aktif dari tanggal berakhir sekarang.
              </p>
            </div>
          </div>
        )}

        <div className="mt-5 grid gap-4 lg:grid-cols-3">
          {GO_PLANS.map((plan) => {
            const product = products.find((item) => item.code === plan.code)!
            const pricing = resolveGoPlanPrice(plan, now)
            const perDay = pricePerDay(pricing.price, plan.days)
            const savings = savingsVsMonthlyPlan(plan, now)
            const isPopular = plan.badge === 'popular'
            const isBestValue = plan.badge === 'best_value'
            const benefits = [
              `${plan.maxGenerations} proses AI mode normal (${dailyLimit}/hari)`,
              `Setelahnya maksimal ${limitedDailyLimit} proses/hari hingga hari ke-${plan.days}`,
              `Semua modul Tryout Premium selama ${plan.days} hari`,
              ...(plan.bonusCredits > 0 ? [`Termasuk ${plan.bonusCredits} Kredit (senilai ${rupiah(plan.bonusCredits * unitPrice)})`] : []),
              'Edit dan unduh CV tanpa batas',
              'Tidak diperpanjang otomatis',
            ]

            return (
              <article
                key={plan.code}
                className={`relative flex flex-col rounded-2xl p-5 transition-shadow ${
                  isPopular
                    ? 'border-2 border-brand-600 bg-gradient-to-b from-[color:var(--hx-f4f8ff)] to-white shadow-[0_12px_28px_rgba(23,100,238,.12)]'
                    : isBestValue
                      ? 'border border-[color:var(--hx-b9e5d3)] bg-gradient-to-b from-[color:var(--hx-f3fcf8)] to-white shadow-[0_8px_22px_rgba(8,167,124,.07)]'
                      : 'border border-[color:var(--hx-dce7f6)] bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-extrabold text-[color:var(--hx-091b4a)]">{plan.name}</h3>
                    <p className="mt-0.5 text-xs font-semibold text-[color:var(--hx-607ca7)]">
                      {perDay < 1_000
                        ? `${rupiah(perDay)}/hari · kurang dari ${rupiah(1_000)}/hari`
                        : `${rupiah(perDay)}/hari`}
                    </p>
                  </div>
                  {isPopular && (
                    <span className="shrink-0 rounded-full bg-brand-600 px-3 py-1 text-[10px] font-bold text-white">Paling populer</span>
                  )}
                  {isBestValue && (
                    <span className="shrink-0 rounded-full bg-emerald-600 px-3 py-1 text-[10px] font-bold text-white">Paling hemat</span>
                  )}
                </div>

                {pricing.promoActive && pricing.promoEndsAt && (
                  <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-900">
                    <span>{pricing.promoLabel}</span> · berakhir {date(pricing.promoEndsAt)} WIB
                  </div>
                )}

                <div className="mt-4">
                  {pricing.promoActive && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[color:var(--hx-8a9ab0)] line-through">{rupiah(pricing.normalPrice)}</span>
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        Hemat {Math.round(((pricing.normalPrice - pricing.price) / pricing.normalPrice) * 100)}%
                      </span>
                    </div>
                  )}
                  <p className="text-3xl font-extrabold tracking-tight text-[color:var(--hx-091b4a)]">
                    {rupiah(pricing.price)}
                    <span className="text-xs font-medium text-[color:var(--hx-607ca7)]"> / {plan.days} hari</span>
                  </p>
                  {savings > 0 && (
                    <p className="mt-1 text-xs font-bold text-emerald-700">
                      {Math.round(plan.days / 30) > 1
                        ? `Hemat ${rupiah(savings)} dibanding ${Math.round(plan.days / 30)}× 30 hari`
                        : `Hemat ${rupiah(savings)} dari harga normal`}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex-1 space-y-2 border-t border-[color:var(--hx-edf2fa)] pt-4 text-[11px] text-[color:var(--hx-40516f)]">
                  {benefits.map((benefit) => (
                    <p key={benefit} className="flex items-start gap-2">
                      <CheckCircle2Icon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                      {benefit}
                    </p>
                  ))}
                </div>

                {!sandboxCheckoutRestricted && (
                  <div className="mt-5">
                    <ProductCheckoutButton
                      productCode={plan.code}
                      label={pass.hasPackage ? `Perpanjang +${plan.days} Hari` : isPopular ? 'Pilih Paling Populer' : `Aktifkan ${plan.days} Hari`}
                      productName={plan.name}
                      amount={rupiah(pricing.price)}
                      description={product.description}
                      className="w-full"
                    />
                  </div>
                )}
              </article>
            )
          })}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2"><VoucherRedeemForm /><ShareCampaignClaim latestClaim={latestClaim} rewardQuantity={getShareCampaignRewardCredits()} /></section>

      <section id="riwayat-pembayaran" className="scroll-mt-24 overflow-hidden rounded-[20px] border border-[color:var(--hx-dce7f6)] bg-white shadow-[0_8px_24px_rgba(27,75,145,.035)]">
        <div className="flex items-center justify-between gap-4 border-b border-[color:var(--hx-edf1f7)] px-5 py-4"><h2 className="flex items-center gap-2 text-base font-extrabold text-[color:var(--hx-091b4a)]"><span className="icon-tile flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-brand-600"><GiftIcon className="icon-art h-4 w-4" /></span>Riwayat pembayaran</h2><span className="text-[10px] font-semibold text-brand-700">{creditSummary.recentOrders.length} transaksi</span></div>
        <div className="divide-y divide-[color:var(--hx-edf1f7)] px-4">{creditSummary.recentOrders.length === 0 ? <p className="py-10 text-center text-sm text-[color:var(--hx-607ca7)]">Belum ada pembayaran.</p> : creditSummary.recentOrders.map((order) => {
          const productName = order.productKind === 'analysis_credit_pack' && order.expectedAmount % getAnalysisCreditUnitPrice() === 0 ? `${order.expectedAmount / getAnalysisCreditUnitPrice()} Kredit` : order.productName
          const paymentExpired = isPaymentLinkExpired(order, now)
          const status = paymentExpired ? { label: 'Tautan kedaluwarsa', className: 'bg-slate-100 text-slate-600' } : orderStatus(order.status)
          return <article key={order.id} className="flex flex-wrap items-center gap-3 py-3"><span className="icon-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-brand-600"><ShoppingCartIcon className="icon-art h-4 w-4" /></span><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-[color:var(--hx-091b4a)]">{productName}</p><p className="mt-1 truncate text-[9px] text-[color:var(--hx-607ca7)]">{order.orderId} · {date(order.createdAt)}</p>{order.status === 'pending' && order.expiresAt && <p className="mt-1 text-[9px] text-amber-700">{paymentExpired ? 'Tautan berlaku hingga' : 'Tautan berlaku sampai'} {date(order.expiresAt)}</p>}</div><p className="text-xs font-bold text-[color:var(--hx-091b4a)]">{rupiah(order.expectedAmount)}</p><span className={`rounded-full px-2.5 py-1 text-[9px] font-bold ${status.className}`}>{status.label}</span>{order.status === 'pending' && <PaymentOrderStatusButton orderId={order.orderId} paymentLink={order.paymentLink && !paymentExpired ? order.paymentLink : null} paymentExpired={paymentExpired} />}</article>
        })}</div>
      </section>
    </div>
  )
}
