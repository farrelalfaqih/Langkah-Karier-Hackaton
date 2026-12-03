'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'

export function PaymentReturnSync({ orderId }: { orderId: string | null }) {
  const router = useRouter()

  React.useEffect(() => {
    if (!orderId) return
    let active = true

    void fetch(`/api/billing/orders/${encodeURIComponent(orderId)}/status`, { method: 'POST' })
      .catch(() => null)
      .finally(() => {
        if (!active) return
        router.replace('/dashboard/saldo', { scroll: false })
        router.refresh()
      })

    return () => { active = false }
  }, [orderId, router])

  return null
}
