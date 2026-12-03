'use client'

import * as React from 'react'
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckCircle2Icon,
  CheckIcon,
  ListTodoIcon,
  LoaderCircleIcon,
  PlusIcon,
} from 'lucide-react'

import type { ResolvedV5ChecklistItem } from '../../../lib/v5-checklist'

type TodoStateEntry = {
  todoId: string
  status: 'open' | 'done' | 'stale'
  priority: boolean
  userPinned: boolean
}

export function ReadinessTodoSectionV5({
  analysisId,
  items,
  interactiveTodos = true,
}: {
  analysisId: string
  items: ResolvedV5ChecklistItem[]
  interactiveTodos?: boolean
}) {
  const [todoMap, setTodoMap] = React.useState<Record<string, TodoStateEntry>>({})
  const [isSyncedAny, setIsSyncedAny] = React.useState(false)
  const [busyKey, setBusyKey] = React.useState<string | null>(null)
  const [syncingAll, setSyncingAll] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!interactiveTodos || !analysisId) return
    let active = true
    fetch(`/api/analyses/${analysisId}/checklist-todos`)
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (!active || !body) return
        if (body.items && typeof body.items === 'object') {
          setTodoMap(body.items as Record<string, TodoStateEntry>)
        }
        setIsSyncedAny(Boolean(body.isSyncedAny))
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [analysisId, interactiveTodos])

  const actionableItems = items.filter((item) => !item.done)
  const alreadyReadyItems = items.filter((item) => item.done)

  const readyCount = items.filter(
    (item) => item.done || todoMap[item.itemKey]?.status === 'done',
  ).length
  const totalCount = items.length
  const allReady = totalCount > 0 && readyCount === totalCount

  async function handleToggleItem(item: ResolvedV5ChecklistItem) {
    if (!interactiveTodos || busyKey || syncingAll) return
    const currentDone = todoMap[item.itemKey]?.status === 'done'
    const nextDone = !currentDone

    const previousMap = todoMap
    const previousSynced = isSyncedAny
    setError(null)
    setBusyKey(item.itemKey)
    setTodoMap((prev) => ({
      ...prev,
      [item.itemKey]: {
        todoId: prev[item.itemKey]?.todoId ?? 'pending',
        status: nextDone ? 'done' : 'open',
        priority: prev[item.itemKey]?.priority ?? (item.priorityTier === 'P0' || item.priorityTier === 'P1'),
        userPinned: true,
      },
    }))
    setIsSyncedAny(true)

    try {
      const response = await fetch(`/api/analyses/${analysisId}/checklist-todos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'toggle_item',
          itemKey: item.itemKey,
          done: nextDone,
        }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok || !body) {
        throw new Error(body?.error ?? 'Status item belum berhasil diperbarui.')
      }
      if (body.items) setTodoMap(body.items as Record<string, TodoStateEntry>)
      setIsSyncedAny(Boolean(body.isSyncedAny))
    } catch (cause) {
      setTodoMap(previousMap)
      setIsSyncedAny(previousSynced)
      setError(cause instanceof Error ? cause.message : 'Status item belum berhasil diperbarui.')
    } finally {
      setBusyKey(null)
    }
  }

  async function handleSyncAll() {
    if (!interactiveTodos || syncingAll || busyKey) return
    setError(null)
    setSyncingAll(true)
    try {
      const response = await fetch(`/api/analyses/${analysisId}/checklist-todos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'sync_all', pin: true }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok || !body) {
        throw new Error(body?.error ?? 'Gagal menyinkronkan ke Todolist Dashboard.')
      }
      if (body.items) setTodoMap(body.items as Record<string, TodoStateEntry>)
      setIsSyncedAny(Boolean(body.isSyncedAny))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal menyinkronkan ke Todolist Dashboard.')
    } finally {
      setSyncingAll(false)
    }
  }

  return (
    <section
      id="todolist-kesiapan-cv"
      className="scroll-mt-28 rounded-2xl border border-neutral-200 bg-white p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <ListTodoIcon className="h-4 w-4 text-brand-600" />
            <h3 className="text-sm font-bold uppercase tracking-wide text-neutral-800">
              Todolist Kesiapan CV
            </h3>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                allReady
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-brand-200 bg-brand-50 text-brand-800'
              }`}
            >
              {allReady ? 'Semua Siap Melamar ✓' : `${readyCount}/${totalCount} Siap`}
            </span>
          </div>
          <p className="mt-1 text-xs text-neutral-500">
            Centang poin revisi yang sudah kamu bereskan di sini atau pantau langsung dari Todolist di Dashboard.
          </p>
        </div>

        {interactiveTodos && actionableItems.length > 0 && (
          <div className="print:hidden">
            {isSyncedAny ? (
              <a
                href="/dashboard"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3 text-xs font-bold text-brand-800 transition hover:bg-brand-100"
              >
                <span>Terhubung ke Todolist Dashboard</span>
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </a>
            ) : (
              <button
                type="button"
                onClick={() => void handleSyncAll()}
                disabled={syncingAll || Boolean(busyKey)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-600 px-3 text-xs font-bold text-white transition hover:bg-brand-700 disabled:opacity-50"
              >
                {syncingAll ? (
                  <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <PlusIcon className="h-3.5 w-3.5" />
                )}
                <span>Pantau di Todolist Dashboard</span>
              </button>
            )}
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
          {error}
        </p>
      )}

      {actionableItems.length > 0 && (
        <div className="mt-4 space-y-2">
          <p className="text-xs font-bold uppercase tracking-wide text-amber-800">
            Perlu Kamu Bereskan ({actionableItems.length})
          </p>
          <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-200 bg-neutral-50/40 px-3.5">
            {actionableItems.map((item) => {
              const state = todoMap[item.itemKey]
              const isChecked = state?.status === 'done'
              const isBusy = busyKey === item.itemKey

              return (
                <li
                  key={item.itemKey}
                  className="flex flex-wrap items-center justify-between gap-2.5 py-3"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    {interactiveTodos ? (
                      <button
                        type="button"
                        onClick={() => void handleToggleItem(item)}
                        disabled={isBusy || syncingAll}
                        aria-pressed={isChecked}
                        aria-label={`Tandai ${isChecked ? 'belum selesai' : 'selesai'}: ${item.label}`}
                        className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded border-2 transition ${
                          isChecked
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-neutral-300 bg-white text-transparent hover:border-brand-600'
                        } disabled:opacity-50`}
                      >
                        {isBusy ? (
                          <LoaderCircleIcon className="h-3 w-3 animate-spin text-brand-600" />
                        ) : (
                          <CheckIcon className="h-3 w-3" />
                        )}
                      </button>
                    ) : (
                      <span
                        className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded border ${
                          isChecked
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                            : 'border-neutral-300 bg-white text-transparent'
                        }`}
                      >
                        <CheckIcon className="h-3 w-3" />
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`text-sm font-medium ${
                            isChecked ? 'text-neutral-400 line-through' : 'text-neutral-900'
                          }`}
                        >
                          {item.label}
                        </span>
                        {isChecked ? (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            Selesai dibereskan
                          </span>
                        ) : (
                          <span className="rounded-full border border-neutral-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-neutral-600">
                            {item.effortLabel}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-neutral-500">{item.helper}</p>
                    </div>
                  </div>

                  {item.targetAnchor && (
                    <a
                      href={item.targetAnchor}
                      className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand-700 hover:underline print:hidden"
                    >
                      <span>Lihat bagian</span>
                      <ArrowUpRightIcon className="h-3.5 w-3.5" />
                    </a>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {alreadyReadyItems.length > 0 && (
        <div className="mt-4 space-y-2">
          <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">
            Sudah Siap di CV Ini ({alreadyReadyItems.length})
          </p>
          <ul className="space-y-1.5 text-sm">
            {alreadyReadyItems.map((item) => (
              <li key={item.itemKey} className="flex items-center gap-2 text-emerald-800">
                <CheckCircle2Icon className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>{item.label}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
