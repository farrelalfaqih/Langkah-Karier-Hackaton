/**
 * Deteksi kontak pada TEKS MENTAH utuh (sebelum chunking per bagian).
 *
 * Kontak di CV sering berada dalam satu baris padat bersama lokasi dan
 * hyperlink, dan nomor telepon ditulis dengan spasi/strip/kurung. Regex
 * lama menuntut nomor tanpa pemisah sehingga "+62 851-5903-1500" dianggap
 * tidak terbaca padahal utuh di PDF.
 */

const EMAIL_PATTERN = /[a-z0-9._%+-]+\s?@\s?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/i

/** Nomor Indonesia: +62 / 62 / 08 diikuti 8-12 digit, pemisah spasi . - ( ) diizinkan. */
const PHONE_CANDIDATE = /(?<![\d])\+?\(?\d[\d\s().-]{8,22}\d(?![\d])/g
const PHONE_NORMALIZED = /^(?:\+?62|0)8\d{7,11}$/

const LINKEDIN_PATTERN = /linkedin\.com|linkedin\s*[:/]/i

export interface DetectedContacts {
  email: boolean
  phone: boolean
  linkedin: boolean
}

export function detectContacts(rawText: string): DetectedContacts {
  const phone = [...rawText.matchAll(PHONE_CANDIDATE)].some(match => {
    const digits = match[0].replace(/[^\d+]/g, '')
    return PHONE_NORMALIZED.test(digits)
  })
  return {
    email: EMAIL_PATTERN.test(rawText),
    phone,
    linkedin: LINKEDIN_PATTERN.test(rawText),
  }
}
