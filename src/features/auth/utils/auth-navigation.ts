/** Preserve internal destinations without allowing protocol-relative/external redirects. */
export function safeAuthNext(value?: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(value)) return '/dashboard'
  return value
}
