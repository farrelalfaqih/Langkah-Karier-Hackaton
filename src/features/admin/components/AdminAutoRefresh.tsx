'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'

/**
 * Auto-refresh halaman admin, tetapi HANYA saat tab terlihat. router.refresh()
 * me-render ulang seluruh server component tree — membiarkannya jalan di tab
 * tersembunyi berarti polling tanpa ada yang melihat hasilnya.
 */
export function AdminAutoRefresh({ intervalMs = 8000 }: { intervalMs?: number }) {
  const router = useRouter()

  React.useEffect(() => {
    let timer: number | undefined

    const start = () => {
      if (timer !== undefined) return
      timer = window.setInterval(() => router.refresh(), intervalMs)
    }

    const stop = () => {
      if (timer === undefined) return
      window.clearInterval(timer)
      timer = undefined
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') start()
      else stop()
    }

    if (document.visibilityState === 'visible') start()
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      stop()
    }
  }, [intervalMs, router])

  return null
}
