import { useEffect, useId, useMemo, useState, type ChangeEvent } from 'react'
import {
  ArrowLeft,
  Camera,
  Lock,
  Search,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useEvent } from '@/features/events/hooks'
import { CameraCapturePanel } from '@/features/photos/components/CameraCapturePanel'
import { ScanningModal } from '@/features/photos/components/ScanningModal'
import { useSelfieSearch } from '@/features/photos/hooks'
import {
  MAX_SELFIE_FILE_SIZE_BYTES,
  resolvePhotoMimeType,
  SUPPORTED_PHOTO_MIME_TYPES,
} from '@/features/photos/types'
import { getErrorMessage } from '@/shared/api/client'
import { StatusPill } from '@/shared/components/StatusPill'
import { Button } from '@/shared/components/ui/button'

type InputMode = 'upload' | 'camera'

const INPUT_MODES: Array<{
  id: InputMode
  label: string
  icon: typeof Upload
}> = [
  { id: 'upload', label: 'Upload Portrait', icon: Upload },
  { id: 'camera', label: 'Use Camera', icon: Camera },
]

function validateSelfieFile(file: File): string | null {
  if (file.size === 0) {
    return 'Selected Selfie file is empty.'
  }
  if (file.size > MAX_SELFIE_FILE_SIZE_BYTES) {
    return 'Selfie exceeds the 10 MB limit.'
  }
  const mimeType = resolvePhotoMimeType(file)
  if (!(SUPPORTED_PHOTO_MIME_TYPES as readonly string[]).includes(mimeType)) {
    return 'Unsupported file format. Please choose a JPEG, PNG, WebP, or HEIC portrait.'
  }
  return null
}

export function SelfieSearchPage() {
  const { eventId = '' } = useParams<{ eventId: string }>()
  const navigate = useNavigate()
  const fileInputId = useId()
  const eventQuery = useEvent(eventId)
  const searchMutation = useSelfieSearch(eventId)

  const [mode, setMode] = useState<InputMode>('upload')
  const [selfieFile, setSelfieFile] = useState<File | null>(null)
  const [validationError, setValidationError] = useState<string | null>(null)

  const previewUrl = useMemo(
    () => (selfieFile ? URL.createObjectURL(selfieFile) : null),
    [selfieFile],
  )

  useEffect(() => {
    if (!previewUrl) return
    return () => {
      URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  function selectSelfie(file: File | null, error: string | null = null) {
    setValidationError(error)
    searchMutation.reset()
    setSelfieFile(file)
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const error = validateSelfieFile(file)
    if (error) {
      selectSelfie(null, error)
      return
    }

    selectSelfie(file)
  }

  function handleCameraCapture(file: File) {
    selectSelfie(file)
  }

  function handleClearSelfie() {
    selectSelfie(null)
  }

  function handleSubmit() {
    if (!selfieFile) return
    searchMutation.mutate(selfieFile, {
      onSuccess: () => {
        navigate(`/events/${eventId}/matches`)
      },
    })
  }

  if (eventQuery.isPending) {
    return (
      <div className="min-h-screen bg-canvas px-4 py-8 sm:px-8">
        <div className="mx-auto max-w-3xl space-y-4">
          <div className="h-6 w-40 animate-pulse rounded bg-surface-elevated" />
          <div className="h-64 animate-pulse rounded-xl border border-hairline bg-surface-elevated" />
        </div>
      </div>
    )
  }

  if (eventQuery.isError || !eventQuery.data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas p-6 text-center">
        <p className="text-sm text-destructive">
          {getErrorMessage(eventQuery.error, 'Could not load Event.')}
        </p>
        <Link
          to="/events"
          className="text-sm font-medium text-primary underline"
        >
          Back to Events Hub
        </Link>
      </div>
    )
  }

  const event = eventQuery.data
  const isReady = event.status === 'READY'
  const activeError =
    validationError ??
    (searchMutation.isError
      ? getErrorMessage(searchMutation.error, 'Selfie search failed.')
      : null)

  return (
    <div className="min-h-screen bg-canvas">
      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8">
        <Link
          to={`/events/${event.id}`}
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink-strong"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to {event.name}
        </Link>

        <section className="rounded-xl border border-hairline bg-surface-elevated p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-serif text-2xl font-medium text-ink-strong sm:text-3xl">
                Selfie Search
              </h1>
              <p className="mt-1 text-sm text-ink-muted">{event.name}</p>
            </div>
            <StatusPill status={event.status} />
          </div>

          <div
            role="note"
            className="mt-4 flex items-start gap-3 rounded-lg border border-hairline bg-surface p-3.5 text-xs text-ink-muted"
          >
            <ShieldCheck
              className="mt-0.5 size-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <p>
              <strong className="font-medium text-ink-strong">
                Zero-retention privacy:
              </strong>{' '}
              Your Selfie is processed strictly in memory to match faces and is
              never saved, logged, or stored on our servers.
            </p>
          </div>
        </section>

        {!isReady ? (
          <section
            role="status"
            className="flex flex-col items-center gap-3 rounded-xl border border-hairline bg-surface-elevated p-8 text-center"
          >
            <div className="flex size-12 items-center justify-center rounded-full border border-hairline bg-surface text-ink-muted">
              <Lock className="size-5" aria-hidden="true" />
            </div>
            <h2 className="font-serif text-xl font-medium text-ink-strong">
              Selfie Search is locked
            </h2>
            <p className="max-w-md text-sm text-ink-muted">
              This Event is currently {event.status}. Selfie Search becomes
              available once the Organizer scans Photos and the Event reaches
              READY status.
            </p>
            <Link
              to={`/events/${event.id}`}
              className="mt-2 inline-flex h-9 items-center justify-center rounded-lg border border-hairline bg-surface px-4 text-sm font-medium text-ink-strong hover:bg-[#ebe8e3]"
            >
              Return to Event Workspace
            </Link>
          </section>
        ) : (
          <section className="flex flex-col gap-5 rounded-xl border border-hairline bg-surface-elevated p-5 sm:p-6">
            <div className="flex flex-wrap gap-2">
              {INPUT_MODES.map(({ id, label, icon: Icon }) => {
                const isActive = mode === id
                return (
                  <Button
                    key={id}
                    type="button"
                    variant={isActive ? 'default' : 'outline'}
                    onClick={() => {
                      setMode(id)
                      handleClearSelfie()
                    }}
                    className={
                      isActive
                        ? 'h-9 gap-1.5 bg-primary text-white hover:bg-primary-hover'
                        : 'h-9 gap-1.5 border-hairline bg-surface text-ink-strong hover:bg-[#ebe8e3]'
                    }
                  >
                    <Icon className="size-4" aria-hidden="true" />
                    {label}
                  </Button>
                )
              })}
            </div>

            {selfieFile && previewUrl ? (
              <div className="flex flex-col items-center gap-4 rounded-xl border border-hairline bg-surface p-5">
                <div className="relative">
                  <img
                    src={previewUrl}
                    alt="Selected Selfie preview"
                    className="max-h-64 rounded-lg object-contain"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    aria-label="Remove selected Selfie"
                    onClick={handleClearSelfie}
                    className="absolute -top-2 -right-2 size-7 rounded-full border border-hairline bg-surface-elevated text-ink-strong shadow"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </Button>
                </div>
                <p className="text-xs text-ink-muted">{selfieFile.name}</p>
              </div>
            ) : mode === 'camera' ? (
              <CameraCapturePanel onCapture={handleCameraCapture} />
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-hairline bg-surface p-8 text-center">
                <Upload
                  className="size-6 text-ink-muted"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="text-sm font-medium text-ink-strong">
                    Choose a clear, solo portrait photo
                  </p>
                  <p className="text-xs text-ink-muted">
                    JPEG, PNG, WebP, or HEIC up to 10 MB. One face per Selfie.
                  </p>
                </div>
                <label
                  htmlFor={fileInputId}
                  className="mt-1 inline-flex h-9 cursor-pointer items-center justify-center rounded-lg border border-hairline bg-surface-elevated px-4 text-sm font-medium text-ink-strong hover:bg-[#ebe8e3]"
                >
                  Upload Portrait
                </label>
                <input
                  id={fileInputId}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic,.heic,.heif"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </div>
            )}

            {activeError && (
              <p
                role="alert"
                className="rounded-lg border border-destructive/30 bg-failed-bg px-3.5 py-2.5 text-xs font-medium text-destructive"
              >
                {activeError}
              </p>
            )}

            <div className="flex justify-end">
              <Button
                type="button"
                disabled={!selfieFile || searchMutation.isPending}
                onClick={handleSubmit}
                className="h-10 gap-2 bg-primary px-5 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50"
              >
                <Search className="size-4" aria-hidden="true" />
                Find My Photos
              </Button>
            </div>
          </section>
        )}
      </main>

      <ScanningModal open={searchMutation.isPending} />
    </div>
  )
}
