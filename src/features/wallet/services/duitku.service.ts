import { createHash, createHmac, timingSafeEqual } from 'crypto'
import { z } from 'zod'

// ---------- Env ----------
function requiredEnv(name: 'DUITKU_MERCHANT_CODE' | 'DUITKU_API_KEY') {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`${name} belum dikonfigurasi.`)
  return value
}

export function isDuitkuConfigured() {
  return Boolean(
    process.env.DUITKU_MERCHANT_CODE?.trim() && process.env.DUITKU_API_KEY?.trim(),
  )
}

export function getDuitkuMode(): 'sandbox' | 'production' {
  const value = process.env.DUITKU_SANDBOX?.trim()
  if (value === 'true') return 'sandbox'
  if (value === 'false') return 'production'
  throw new Error('DUITKU_SANDBOX harus diatur eksplisit ke true atau false.')
}

function getMerchantCode() {
  return requiredEnv('DUITKU_MERCHANT_CODE')
}

function getApiKey() {
  return requiredEnv('DUITKU_API_KEY')
}

function getApiBase() {
  return getDuitkuMode() === 'sandbox'
    ? 'https://api-sandbox.duitku.com'
    : 'https://api-prod.duitku.com'
}

export function validateDuitkuPaymentUrl(paymentUrl: string, mode: 'sandbox' | 'production'): boolean {
  try {
    const url = new URL(paymentUrl)
    const expectedHost = mode === 'sandbox' ? 'app-sandbox.duitku.com' : 'app-prod.duitku.com'
    return url.protocol === 'https:' && url.hostname === expectedHost
  } catch {
    return false
  }
}

// ---------- Create Invoice (Duitku POP) ----------
const CreateResponseSchema = z.object({
  reference: z.string().min(1),
  paymentUrl: z.string().url(),
  statusCode: z.string(),
  statusMessage: z.string().optional(),
})

export interface CreateDuitkuTransactionInput {
  orderId: string
  amount: number
  productDetails: string
  email: string
  callbackUrl: string
  returnUrl: string
}

export interface DuitkuTransaction {
  reference: string
  paymentUrl: string
  expiresAt: Date
  isSandbox: boolean
}

/**
 * Membuat invoice Duitku POP (halaman pembayaran Duitku menampilkan seluruh
 * metode). Signature header = HMAC-SHA256(merchantCode + timestamp, apiKey).
 * Dokumentasi: https://docs.duitku.com/pop/id/
 */
export function createDuitkuInvoiceSignature(merchantCode: string, timestamp: string) {
  return createHmac('sha256', getApiKey()).update(merchantCode + timestamp).digest('hex')
}

export async function createDuitkuTransaction(
  input: CreateDuitkuTransactionInput,
): Promise<DuitkuTransaction> {
  const mode = getDuitkuMode()
  const merchantCode = getMerchantCode()
  const timestamp = Date.now().toString()
  const signature = createDuitkuInvoiceSignature(merchantCode, timestamp)

  const raw = await fetch(`${getApiBase()}/api/merchant/createInvoice`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'x-duitku-merchantcode': merchantCode,
      'x-duitku-timestamp': timestamp,
      'x-duitku-signature': signature,
    },
    body: JSON.stringify({
      paymentAmount: input.amount,
      merchantOrderId: input.orderId,
      productDetails: input.productDetails,
      email: input.email,
      callbackUrl: input.callbackUrl,
      returnUrl: input.returnUrl,
      expiryPeriod: 60,
      paymentMethod: '',
      itemDetails: [
        {
          name: input.productDetails.slice(0, 50),
          quantity: 1,
          price: input.amount,
        },
      ],
    }),
    signal: AbortSignal.timeout(15_000),
    cache: 'no-store',
  })

  const body = (await raw.json().catch(() => null)) as unknown
  if (!raw.ok) {
    console.error('[duitku] createInvoice rejected:', raw.status, body)
    throw new Error(`Duitku menolak permintaan (${raw.status}).`)
  }

  const parsed = CreateResponseSchema.parse(body)
  if (parsed.statusCode !== '00') {
    throw new Error(`Duitku: ${parsed.statusMessage ?? 'invoice gagal dibuat.'}`)
  }
  if (!validateDuitkuPaymentUrl(parsed.paymentUrl, mode)) {
    throw new Error('Duitku mengembalikan URL pembayaran yang tidak sesuai dengan mode transaksi.')
  }

  return {
    reference: parsed.reference,
    paymentUrl: parsed.paymentUrl,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    isSandbox: mode === 'sandbox',
  }
}

// ---------- Callback signature ----------
export interface DuitkuCallbackIdentity {
  merchantCode: string
  amount: string
  merchantOrderId: string
  signature: string
}

export function duitkuCallbackEventKey(input: DuitkuCallbackIdentity & { reference: string; resultCode: string }) {
  const identity = JSON.stringify([
    input.merchantCode, input.amount, input.merchantOrderId, input.reference,
    input.resultCode, input.signature.toLowerCase(),
  ])
  return `duitku:${createHash('sha256').update(identity).digest('hex')}`
}

export function verifyDuitkuCallbackSignature(
  input: DuitkuCallbackIdentity,
): boolean {
  const apiKey = getApiKey()
  const stringToSign = `${input.merchantCode}${input.amount}${input.merchantOrderId}`
  const expected = createHmac('sha256', apiKey).update(stringToSign).digest('hex')
  const provided = Buffer.from((input.signature ?? '').toLowerCase(), 'hex')
  if (provided.length === 0) return false
  const expectedBuffer = Buffer.from(expected, 'hex')
  return expectedBuffer.length === provided.length && timingSafeEqual(expectedBuffer, provided)
}
