'use client'

import Image from 'next/image'
import {
  Building2Icon,
  LinkIcon,
  LoaderCircleIcon,
  PaperclipIcon,
  SaveIcon,
  XIcon,
} from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { StickyNoteIcon } from '@/components/ui/theme-icons'
import { BriefcaseBusinessIcon, CalendarDaysIcon, FileTextIcon, ListChecksIcon, UserRoundIcon } from '@/components/ui/illustrated-icons'
import * as React from 'react'

import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import type {
  ApplicationOutcome,
  ApplicationStage,
} from '@/features/job-applications/schemas/job-application.schema'
import type {
  JobApplicationItem,
  ResumeDocumentItem,
} from '@/features/job-applications/types'

type UiStatus =
  | ApplicationStage
  | 'accepted'
  | 'rejected'
  | 'ghosted'
  | 'withdrawn'

const processStatuses = new Set<UiStatus>([
  'saved',
  'applied',
  'screening',
  'assessment',
  'interview',
  'offer',
])

const terminalStatuses = new Set<UiStatus>([
  'accepted',
  'rejected',
  'ghosted',
  'withdrawn',
])

const statusLabels: Record<UiStatus, string> = {
  saved: 'Tersimpan / belum dilamar',
  applied: 'Sudah melamar',
  screening: 'Screening recruiter',
  assessment: 'Tes / assessment',
  interview: 'Interview',
  offer: 'Offer',
  accepted: 'Diterima',
  rejected: 'Ditolak',
  ghosted: 'Tidak ada kabar',
  withdrawn: 'Mengundurkan diri',
}

const statusDescriptions: Record<UiStatus, string> = {
  saved:
    'Lowongan baru disimpan dan belum masuk sebagai lamaran terkirim.',
  applied:
    'Lamaran sudah dikirim dan sedang menunggu perkembangan.',
  screening:
    'CV atau profil sedang ditinjau oleh recruiter.',
  assessment:
    'Proses sudah masuk ke tes, studi kasus, atau assessment.',
  interview:
    'Proses rekrutmen sudah masuk ke tahap interview.',
  offer:
    'Perusahaan sudah memberikan atau sedang membahas penawaran.',
  accepted:
    'Kamu menerima penawaran. Tahap akan dicatat sebagai Offer.',
  rejected:
    'Proses berakhir dengan penolakan. Tahap terakhir tetap dipertahankan.',
  ghosted:
    'Belum ada kabar lanjutan dari perusahaan. Tahap terakhir tetap dipertahankan.',
  withdrawn:
    'Kamu memilih mengundurkan diri. Tahap terakhir tetap dipertahankan.',
}

const commonSources = [
  'LinkedIn',
  'JobStreet',
  'Glints',
  'Kalibrr',
  'Website perusahaan',
  'Referral',
  'Job fair',
  'Media sosial',
]

function getInitialStatus(
  application: JobApplicationItem | null,
): UiStatus {
  if (!application) return 'saved'

  if (application.outcome === 'active') {
    return application.stage
  }

  return application.outcome
}

function toInputDate(
  value: string | null | undefined,
) {
  if (!value) return ''

  return new Date(value).toLocaleDateString(
    'en-CA',
    {
      timeZone: 'Asia/Jakarta',
    },
  )
}

function dateToIso(
  value: FormDataEntryValue | null,
) {
  if (
    typeof value !== 'string' ||
    !value
  ) {
    return null
  }

  return new Date(
    `${value}T12:00:00+07:00`,
  ).toISOString()
}

function textValue(
  formData: FormData,
  name: string,
) {
  const value = formData.get(name)

  if (typeof value !== 'string') {
    return null
  }

  return value.trim() || null
}

const fieldClassName =
  'min-h-11 w-full rounded-xl border border-[color:var(--hx-d7e2f0)] bg-white px-3.5 text-sm text-[color:var(--hx-233657)] outline-none transition placeholder:text-[color:var(--hx-9aa9bd)] hover:border-[color:var(--hx-bfd0e6)] focus:border-brand-500 focus:ring-3 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400'

const iconFieldClassName =
  `${fieldClassName} pl-12`

function FieldIcon({
  icon: Icon,
  tone = 'blue',
  multiline = false,
}: {
  icon: React.ComponentType<{
    className?: string
  }>
  tone?: 'blue' | 'orange' | 'violet' | 'rose' | 'emerald' | 'cyan' | 'amber'
  multiline?: boolean
}) {
  const toneClasses = {
    blue: 'bg-blue-50 text-blue-600',
    orange: 'bg-orange-50 text-orange-600',
    violet: 'bg-violet-50 text-violet-600',
    rose: 'bg-rose-50 text-rose-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    cyan: 'bg-cyan-50 text-cyan-600',
    amber: 'bg-amber-50 text-amber-600',
  }

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute left-2 flex h-8 w-8 items-center justify-center rounded-lg ${multiline ? 'top-2' : 'top-1/2 -translate-y-1/2'} ${toneClasses[tone]}`}
    >
      <Icon className="h-4 w-4" />
    </span>
  )
}

export function ApplicationFormModal({
  application,
  resumeDocuments,
  onClose,
  onSaved,
}: {
  application: JobApplicationItem | null
  resumeDocuments: ResumeDocumentItem[]
  onClose: () => void
  onSaved: () => void
}) {
  const editing = Boolean(application)

  const [submitting, setSubmitting] =
    React.useState(false)

  const [error, setError] =
    React.useState<string | null>(null)

  const [pendingReopenFormData, setPendingReopenFormData] =
    React.useState<FormData | null>(null)

  const [status, setStatus] =
    React.useState<UiStatus>(
      getInitialStatus(application),
    )

  const [notesLength, setNotesLength] =
    React.useState(
      application?.notes?.length ?? 0,
    )

  const companyInputRef =
    React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    function closeOnEscape(
      event: KeyboardEvent,
    ) {
      if (event.key === 'Escape' && !pendingReopenFormData) {
        onClose()
      }
    }

    document.addEventListener(
      'keydown',
      closeOnEscape,
    )

    document.body.style.overflow =
      'hidden'

    companyInputRef.current?.focus()

    return () => {
      document.removeEventListener(
        'keydown',
        closeOnEscape,
      )

      document.body.style.overflow =
        ''
    }
  }, [onClose, pendingReopenFormData])

  const requiresAppliedDate =
    status !== 'saved'

  const hasOptionalDetails = Boolean(
    application?.jobUrl ||
      application?.source ||
      application?.resumeDocumentId ||
      application?.roleDescription ||
      application?.notes,
  )

  async function submit(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()
    setError(null)

    const formData =
      new FormData(event.currentTarget)

    if (
      application &&
      application.outcome !== 'active' &&
      processStatuses.has(status)
    ) {
      setPendingReopenFormData(formData)
      return
    }

    await saveFormData(formData)
  }

  async function confirmReopen() {
    if (!pendingReopenFormData) return
    await saveFormData(pendingReopenFormData)
    setPendingReopenFormData(null)
  }

  async function saveFormData(formData: FormData) {
    setError(null)

    let stage: ApplicationStage
    let outcome: ApplicationOutcome

    if (
      terminalStatuses.has(status)
    ) {
      if (status === 'accepted') {
        stage = 'offer'
        outcome = 'accepted'
      } else {
        /*
         * Untuk terminal outcome, pertahankan
         * recruitment depth terakhir.
         *
         * Jika user membuat historical application
         * langsung sebagai terminal status, fallback
         * konservatifnya adalah applied.
         */
        stage =
          application?.stage ??
          'applied'

        outcome =
          status as ApplicationOutcome
      }
    } else {
      stage =
        status as ApplicationStage

      outcome = 'active'
    }

    setSubmitting(true)

    const payload = {
      companyName:
        textValue(
          formData,
          'companyName',
        ),

      roleTitle:
        textValue(
          formData,
          'roleTitle',
        ),

      stage,

      outcome,

      appliedAt:
        status === 'saved'
          ? null
          : dateToIso(
              formData.get(
                'appliedAt',
              ),
            ),

      jobUrl:
        textValue(
          formData,
          'jobUrl',
        ),

      source:
        textValue(
          formData,
          'source',
        ),

      resumeDocumentId:
        textValue(
          formData,
          'resumeDocumentId',
        ),

      roleDescription:
        textValue(
          formData,
          'roleDescription',
        ),

      notes:
        textValue(
          formData,
          'notes',
        ),
    }

    try {
      const response = await fetch(
        application
          ? `/api/job-applications/${application.id}`
          : '/api/job-applications',
        {
          method:
            application
              ? 'PATCH'
              : 'POST',

          headers: {
            'Content-Type':
              'application/json',
          },

          body: JSON.stringify(
            payload,
          ),
        },
      )

      const body = await response
        .json()
        .catch(() => null)

      if (!response.ok) {
        throw new Error(
          body?.error ??
            'Lamaran belum berhasil disimpan.',
        )
      }

      onSaved()
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Lamaran belum berhasil disimpan.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const today = toInputDate(
    new Date().toISOString(),
  )

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[color:var(--hx-scrim-10234d)]/45 p-0 backdrop-blur-[3px] sm:items-center sm:p-5">
      <button
        type="button"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
        aria-label="Tutup formulir"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="application-form-title"
        className="relative z-10 flex max-h-[96vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[26px] border border-[color:var(--hx-d7e3f2)] bg-white shadow-[0_30px_90px_rgba(16,35,77,.28)] sm:max-h-[92vh] sm:rounded-[26px]"
      >
        <header className="relative min-h-[190px] shrink-0 overflow-hidden border-b border-[color:var(--hx-d9e7f7)] bg-[linear-gradient(115deg,var(--hx-f7fbff)_0%,var(--hx-eaf4ff)_52%,var(--hx-edf0ff)_100%)] px-5 py-5 sm:min-h-[220px] sm:px-8 sm:py-7">
          <div className="pointer-events-none absolute -left-12 -top-16 h-48 w-48 rounded-full bg-white/70 blur-2xl" />
          <div className="pointer-events-none absolute right-[22%] top-5 h-3 w-3 rotate-45 rounded-sm bg-amber-300 shadow-[0_0_16px_rgba(251,191,36,.75)]" />
          <div className="pointer-events-none absolute bottom-10 right-[39%] h-3 w-3 rotate-45 rounded-sm bg-emerald-400 shadow-[0_0_16px_rgba(52,211,153,.6)]" />

          <div className="relative z-10 max-w-[66%] sm:max-w-[58%]">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white/80 px-3 py-1.5 text-[11px] font-bold text-brand-700 shadow-sm backdrop-blur">
              <BriefcaseBusinessIcon className="h-3.5 w-3.5" />
              Tracker Lamaran
            </span>

            <h2
              id="application-form-title"
              className="mt-4 text-2xl font-black tracking-tight text-[color:var(--hx-091b4a)] sm:text-3xl"
            >
              {editing
                ? 'Perbarui Lamaran'
                : 'Tambah Lamaran'}
            </h2>

            <p className="mt-2 max-w-md text-xs leading-5 text-[color:var(--hx-617594)] sm:text-sm sm:leading-6">
              Simpan lamaran kerja agar progres rekrutmenmu lebih mudah dipantau.
            </p>
          </div>

          <Image
            src="/images/illustrations/career-applications-soft.webp"
            alt=""
            width={960}
            height={640}
            className="pointer-events-none absolute bottom-0 -right-6 h-full w-[160px] select-none object-contain sm:right-0 sm:w-[250px]"
            priority
            unoptimized
          />

          <p className="dashboard-handwriting pointer-events-none absolute bottom-8 right-[27%] hidden max-w-[120px] -rotate-6 text-center text-base leading-4 text-brand-700 sm:block">
            Satu langkah lebih dekat ke karier impianmu
          </p>

          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-white/80 bg-white/85 text-[color:var(--hx-607293)] shadow-sm backdrop-blur transition hover:bg-white hover:text-[color:var(--hx-233657)] sm:right-5 sm:top-5"
            aria-label="Tutup"
          >
            <XIcon className="h-5 w-5" />
          </button>
        </header>

        <form
          onSubmit={submit}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
            <section>
              <div className="mb-5">
                <h3 className="text-sm font-extrabold text-[color:var(--hx-172b52)]">
                  Informasi Lamaran
                </h3>

                <p className="mt-1 text-[11px] leading-5 text-[color:var(--hx-7b8ba5)]">
                  Empat informasi ini sudah
                  cukup untuk mulai melacak
                  lamaran.
                </p>
              </div>

              <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
                <label className="text-xs font-semibold text-[color:var(--hx-40516f)]">
                  Nama perusahaan{' '}
                  <span className="text-red-500">
                    *
                  </span>

                  <span className="relative mt-1.5 block">
                    <FieldIcon
                      icon={
                        Building2Icon
                      }
                      tone="blue"
                    />

                    <input
                      ref={
                        companyInputRef
                      }
                      name="companyName"
                      required
                      minLength={2}
                      maxLength={160}
                      defaultValue={
                        application?.companyName ??
                        ''
                      }
                      placeholder="Contoh: Tokopedia"
                      className={
                        iconFieldClassName
                      }
                    />
                  </span>
                </label>

                <label className="text-xs font-semibold text-[color:var(--hx-40516f)]">
                  Posisi{' '}
                  <span className="text-red-500">
                    *
                  </span>

                  <span className="relative mt-1.5 block">
                    <FieldIcon
                      icon={
                        UserRoundIcon
                      }
                      tone="orange"
                    />

                    <input
                      name="roleTitle"
                      required
                      minLength={2}
                      maxLength={160}
                      defaultValue={
                        application?.roleTitle ??
                        ''
                      }
                      placeholder="Contoh: Frontend Developer"
                      className={
                        iconFieldClassName
                      }
                    />
                  </span>
                </label>

                <label className="text-xs font-semibold text-[color:var(--hx-40516f)]">
                  Status Lamaran{' '}
                  <span className="text-red-500">
                    *
                  </span>

                  <span className="relative mt-1.5 block">
                    <FieldIcon
                      icon={
                        ListChecksIcon
                      }
                      tone="violet"
                    />

                    <select
                      value={status}
                      onChange={(
                        event,
                      ) => {
                        setStatus(
                          event.target
                            .value as UiStatus,
                        )
                        setError(null)
                      }}
                      className={`${iconFieldClassName} appearance-none pr-9`}
                    >
                      <optgroup label="Proses Rekrutmen">
                        <option value="saved">
                          Tersimpan /
                          belum dilamar
                        </option>

                        <option value="applied">
                          Sudah melamar
                        </option>

                        <option value="screening">
                          Screening
                          recruiter
                        </option>

                        <option value="assessment">
                          Tes /
                          assessment
                        </option>

                        <option value="interview">
                          Interview
                        </option>

                        <option value="offer">
                          Offer
                        </option>
                      </optgroup>

                      <optgroup label="Hasil">
                        <option value="accepted">
                          Diterima
                        </option>

                        <option value="rejected">
                          Ditolak
                        </option>

                        <option value="ghosted">
                          Tidak ada
                          kabar
                        </option>

                        <option value="withdrawn">
                          Mengundurkan
                          diri
                        </option>
                      </optgroup>
                    </select>
                  </span>
                </label>

                {requiresAppliedDate && (
                  <label className="text-xs font-semibold text-[color:var(--hx-40516f)]">
                    Tanggal melamar{' '}
                    <span className="text-red-500">
                      *
                    </span>

                    <span className="relative mt-1.5 block">
                      <FieldIcon
                        icon={
                          CalendarDaysIcon
                        }
                        tone="rose"
                      />

                      <input
                        name="appliedAt"
                        type="date"
                        required
                        defaultValue={
                          toInputDate(
                            application?.appliedAt,
                          ) ||
                          (!editing
                            ? today
                            : '')
                        }
                        className={
                          iconFieldClassName
                        }
                      />
                    </span>
                  </label>
                )}
              </div>

              <div className="mt-4 rounded-xl border border-blue-100 bg-[color:var(--hx-f5f9ff)] px-4 py-3 text-[11px] leading-5 text-[color:var(--hx-5f7394)]">
                <span className="font-bold text-brand-700">
                  {
                    statusLabels[
                      status
                    ]
                  }
                  :
                </span>{' '}
                {
                  statusDescriptions[
                    status
                  ]
                }
              </div>
            </section>

            <details
              className="group mt-5 overflow-hidden rounded-2xl border border-[color:var(--hx-e1e9f4)] bg-[color:var(--hx-fbfcff)]"
              open={
                !editing ||
                hasOptionalDetails
              }
            >
              <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-4 text-sm font-bold text-[color:var(--hx-233657)]">
                <span className="flex items-center gap-2.5">
                  <span className="icon-tile flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-brand-600">
                    <PaperclipIcon className="icon-art h-4 w-4" />
                  </span>

                  Tambah detail opsional
                </span>

                <span className="text-xs font-medium text-[color:var(--hx-8291a8)]">
                  Opsional
                </span>
              </summary>

              <div className="border-t border-[color:var(--hx-e6edf6)] px-4 py-5">
                <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-[color:var(--hx-40516f)]">
                    Sumber lowongan

                    <span className="relative mt-1.5 block">
                      <FieldIcon
                        icon={
                          LinkIcon
                        }
                        tone="blue"
                      />

                      <input
                        name="source"
                        list="application-source-options"
                        maxLength={100}
                        defaultValue={
                          application?.source ??
                          ''
                        }
                        placeholder="Contoh: LinkedIn"
                        className={
                          iconFieldClassName
                        }
                      />

                      <datalist id="application-source-options">
                        {commonSources.map(
                          (
                            source,
                          ) => (
                            <option
                              key={
                                source
                              }
                              value={
                                source
                              }
                            />
                          ),
                        )}
                      </datalist>
                    </span>
                  </label>

                  <label className="text-xs font-semibold text-[color:var(--hx-40516f)]">
                    Tautan lowongan

                    <span className="relative mt-1.5 block">
                      <FieldIcon
                        icon={
                          LinkIcon
                        }
                        tone="emerald"
                      />

                      <input
                        name="jobUrl"
                        type="url"
                        maxLength={2000}
                        defaultValue={
                          application?.jobUrl ??
                          ''
                        }
                        placeholder="https://..."
                        className={
                          iconFieldClassName
                        }
                      />
                    </span>
                  </label>

                  <label className="text-xs font-semibold text-[color:var(--hx-40516f)] sm:col-span-2">
                    CV yang digunakan

                    <span className="relative mt-1.5 block">
                      <FieldIcon
                        icon={
                          FileTextIcon
                        }
                        tone="cyan"
                      />

                      <select
                        name="resumeDocumentId"
                        defaultValue={
                          application?.resumeDocumentId ??
                          ''
                        }
                        className={`${iconFieldClassName} appearance-none pr-9`}
                      >
                        <option value="">
                          Belum memilih
                          dokumen CV
                        </option>

                        {resumeDocuments.map(
                          (
                            document,
                          ) => (
                            <option
                              key={
                                document.id
                              }
                              value={
                                document.id
                              }
                            >
                              {
                                document.title
                              }{' '}
                              · versi{' '}
                              {
                                document.versionNumber
                              }
                              {document.filename
                                ? ` · ${document.filename}`
                                : ''}
                            </option>
                          ),
                        )}
                      </select>
                    </span>
                  </label>

                  <label className="text-xs font-semibold text-[color:var(--hx-40516f)] sm:col-span-2">
                    Ringkasan lowongan

                    <span className="relative mt-1.5 block">
                      <FieldIcon
                        icon={StickyNoteIcon}
                        tone="violet"
                        multiline
                      />

                      <textarea
                        name="roleDescription"
                        rows={3}
                        maxLength={5000}
                        defaultValue={
                          application?.roleDescription ??
                          ''
                        }
                        placeholder="Deskripsi atau informasi penting dari lowongan..."
                        className={`${fieldClassName} min-h-24 resize-y py-3 pl-12 leading-5`}
                      />
                    </span>
                  </label>

                  <label className="text-xs font-semibold text-[color:var(--hx-40516f)] sm:col-span-2">
                    Catatan pribadi

                    <span className="relative mt-1.5 block">
                      <FieldIcon
                        icon={StickyNoteIcon}
                        tone="amber"
                        multiline
                      />

                      <textarea
                        name="notes"
                        rows={3}
                        maxLength={5000}
                        defaultValue={
                          application?.notes ??
                          ''
                        }
                        onChange={(
                          event,
                        ) =>
                          setNotesLength(
                            event.target
                              .value
                              .length,
                          )
                        }
                        placeholder="Nama recruiter, hasil percakapan, atau catatan lainnya..."
                        className={`${fieldClassName} min-h-24 resize-y py-3 pl-12 leading-5`}
                      />
                    </span>

                    <span className="mt-1 block text-right text-[10px] font-normal text-[color:var(--hx-93a0b4)]">
                      {notesLength.toLocaleString(
                        'id-ID',
                      )}
                      /5.000
                    </span>
                  </label>
                </div>
              </div>
            </details>

            {error && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-xs font-medium leading-5 text-red-700"
              >
                <XIcon className="mt-0.5 h-4 w-4 shrink-0" />
                {error}
              </div>
            )}
          </div>

          <footer className="flex shrink-0 flex-col-reverse gap-2 border-t border-[color:var(--hx-dfe8f3)] bg-[color:var(--hx-f8fbff)] px-5 py-4 sm:flex-row sm:justify-end sm:px-7">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 rounded-xl border border-[color:var(--hx-cad8e9)] bg-white px-6 text-sm font-semibold text-[color:var(--hx-536785)] transition hover:bg-slate-50"
            >
              Batal
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 text-sm font-semibold text-white shadow-[0_7px_16px_rgba(37,99,235,.2)] transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <LoaderCircleIcon className="h-4 w-4 animate-spin" />
              ) : (
                <SaveIcon className="h-4 w-4" />
              )}

              {editing
                ? 'Simpan Perubahan'
                : 'Simpan Lamaran'}
            </button>
          </footer>
        </form>
      </section>

      <ConfirmationDialog
        open={pendingReopenFormData !== null}
        variant="warning"
        title="Buka kembali lamaran ini?"
        description="Lamaran sebelumnya sudah selesai. Status baru akan mengaktifkan kembali proses rekrutmen dan muncul di daftar lamaran aktif."
        confirmLabel="Ya, Buka Kembali"
        cancelLabel="Batal"
        busy={submitting}
        details={application ? <div><p className="font-bold text-[color:var(--hx-263756)]">{application.companyName}</p><p className="mt-1 text-xs text-[color:var(--hx-607ca7)]">{application.roleTitle}</p></div> : null}
        onCancel={() => { if (!submitting) setPendingReopenFormData(null) }}
        onConfirm={confirmReopen}
      />
    </div>
  )
}
