'use client'

import * as React from 'react'
import Script from 'next/script'

type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string
      action: string
      theme: 'light'
      size: 'flexible'
      callback: (token: string) => void
      'expired-callback': () => void
      'error-callback': () => void
    },
  ) => string
  remove: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

export function TurnstileWidget(props: {
  siteKey: string
  action: 'login' | 'register'
  resetKey: number
  onTokenChange: (token: string | null) => void
}) {
  const { siteKey, action, resetKey, onTokenChange } = props
  const containerRef = React.useRef<HTMLDivElement>(null)
  const widgetIdRef = React.useRef<string | null>(null)
  const [failed, setFailed] = React.useState(false)

  const renderWidget = React.useCallback(() => {
    const container = containerRef.current
    const turnstile = window.turnstile
    if (!container || !turnstile) return

    if (widgetIdRef.current) {
      turnstile.remove(widgetIdRef.current)
      widgetIdRef.current = null
    }

    setFailed(false)
    onTokenChange(null)
    widgetIdRef.current = turnstile.render(container, {
      sitekey: siteKey,
      action,
      theme: 'light',
      size: 'flexible',
      callback: (token) => onTokenChange(token),
      'expired-callback': () => onTokenChange(null),
      'error-callback': () => {
        onTokenChange(null)
        setFailed(true)
      },
    })
  }, [action, onTokenChange, siteKey])

  React.useEffect(() => {
    renderWidget()

    return () => {
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current)
        widgetIdRef.current = null
      }
    }
  }, [renderWidget, resetKey])

  return (
    <div className="space-y-2">
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={renderWidget}
      />
      <div ref={containerRef} className="min-h-[65px] w-full" />
      {failed && (
        <p className="text-xs leading-5 text-red-700" role="alert">
          Verifikasi keamanan gagal dimuat. Periksa koneksi lalu muat ulang halaman.
        </p>
      )}
    </div>
  )
}
