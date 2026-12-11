import {
  ChevronLeft,
  ChevronRight,
  Download,
  ImagePlus,
  Loader2,
  Trash2,
} from 'lucide-react'
import { getErrorMessage } from '@/shared/api/client'
import { StatusPill } from '@/shared/components/StatusPill'
import { Button } from '@/shared/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/shared/components/ui/dialog'
import { usePhoto } from '../hooks'
import type { PhotoStatus } from '../types'

export interface LightboxPhoto {
  id: string
  filename: string
  url: string
  mime_type?: string
  file_size?: number
  processing_status?: PhotoStatus
}

interface PhotoLightboxModalProps {
  photo: LightboxPhoto | null
  open: boolean
  onOpenChange: (open: boolean) => void
  isOrganizer: boolean
  isCover: boolean
  subtitle?: string
  onSetCover?: (photoId: string) => void
  isSettingCover?: boolean
  setCoverError?: string | null
  onDeletePhoto?: (photoId: string) => void
  onPrev?: () => void
  onNext?: () => void
  hasPrev?: boolean
  hasNext?: boolean
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(1)} KB`
  const mb = kb / 1024
  return `${mb.toFixed(1)} MB`
}

export function PhotoLightboxModal({
  photo,
  open,
  onOpenChange,
  isOrganizer,
  isCover,
  subtitle,
  onSetCover,
  isSettingCover = false,
  setCoverError = null,
  onDeletePhoto,
  onPrev,
  onNext,
  hasPrev = false,
  hasNext = false,
}: PhotoLightboxModalProps) {
  const { data, isPending, isError, error, refetch } = usePhoto(
    open ? photo?.id : null,
  )

  const previewUrl = data?.url ?? photo?.url
  const filename = data?.filename ?? photo?.filename ?? 'Photo'
  const mimeType = data?.mime_type ?? photo?.mime_type ?? 'image/*'
  const isUploading = photo?.processing_status === 'UPLOADING'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] w-full max-w-[calc(100%-1.5rem)] overflow-y-auto p-0 sm:max-w-4xl">
        <div className="grid grid-cols-1 md:grid-cols-[1fr_300px]">
          <div className="relative flex min-h-[260px] items-center justify-center bg-[#1c1917] p-4 sm:min-h-[380px] md:min-h-[480px]">
            {isPending && !previewUrl ? (
              <div className="flex flex-col items-center gap-2 text-white/80">
                <Loader2 className="size-6 animate-spin" aria-hidden="true" />
                <span className="text-xs">Loading full-resolution Photo...</span>
              </div>
            ) : previewUrl ? (
              <img
                src={previewUrl}
                alt={filename}
                className="max-h-[60dvh] w-auto max-w-full rounded object-contain md:max-h-[75dvh]"
              />
            ) : null}

            {hasPrev && onPrev && (
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label="Previous Photo"
                onClick={onPrev}
                className="absolute top-1/2 left-3 -translate-y-1/2 rounded-full bg-white/90 text-ink-strong shadow hover:bg-white"
              >
                <ChevronLeft className="size-5" aria-hidden="true" />
              </Button>
            )}

            {hasNext && onNext && (
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label="Next Photo"
                onClick={onNext}
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full bg-white/90 text-ink-strong shadow hover:bg-white"
              >
                <ChevronRight className="size-5" aria-hidden="true" />
              </Button>
            )}
          </div>

          <div className="flex min-w-0 flex-col justify-between gap-6 border-t border-hairline bg-surface-elevated p-5 md:border-t-0 md:border-l">
            <div className="flex min-w-0 flex-col gap-4">
              <div className="min-w-0">
                <DialogTitle className="font-serif text-xl font-medium text-ink-strong">
                  Photo Details
                </DialogTitle>
                <DialogDescription className="mt-1 truncate text-sm font-medium text-ink-strong">
                  {filename}
                </DialogDescription>
                {subtitle && (
                  <p className="mt-1 text-xs font-medium text-primary">
                    {subtitle}
                  </p>
                )}
              </div>

              {photo?.processing_status && (
                <div>
                  <StatusPill status={photo.processing_status} />
                </div>
              )}

              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t border-hairline pt-4 text-xs">
                <dt className="text-ink-muted">Format</dt>
                <dd className="text-right font-medium text-ink-strong">
                  {mimeType}
                </dd>

                {typeof photo?.file_size === 'number' && (
                  <>
                    <dt className="text-ink-muted">Size</dt>
                    <dd className="text-right font-medium text-ink-strong">
                      {formatFileSize(photo.file_size)}
                    </dd>
                  </>
                )}
              </dl>

              {isError && (
                <div className="rounded-lg border border-destructive/30 bg-failed-bg p-3 text-xs text-destructive">
                  <p>{getErrorMessage(error, 'Could not load full-res Photo URL.')}</p>
                  <button
                    type="button"
                    onClick={() => void refetch()}
                    className="mt-1.5 font-medium underline"
                  >
                    Retry
                  </button>
                </div>
              )}

              {data?.url ? (
                <a
                  href={data.url}
                  download={filename}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Download className="size-4" aria-hidden="true" />
                  Download Original
                </a>
              ) : (
                <Button
                  type="button"
                  disabled
                  className="h-10 w-full gap-2 rounded-lg bg-primary text-sm font-medium text-white opacity-60"
                >
                  <Download className="size-4" aria-hidden="true" />
                  {isPending ? 'Preparing Download...' : 'Download Unavailable'}
                </Button>
              )}
            </div>

            {isOrganizer && photo && (
              <div className="flex flex-col gap-2.5 border-t border-hairline pt-4">
                <span className="text-[11px] font-medium tracking-[0.55px] uppercase text-ink-muted">
                  Organizer Actions
                </span>

                {onSetCover && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isUploading || isCover || isSettingCover}
                    onClick={() => onSetCover(photo.id)}
                    className="h-9 w-full justify-center gap-2 border-hairline bg-surface text-ink-strong hover:bg-[#ebe8e3]"
                  >
                    <ImagePlus className="size-4" aria-hidden="true" />
                    {isCover
                      ? 'Current Event Cover'
                      : isSettingCover
                        ? 'Updating Cover...'
                        : 'Set as Event Cover'}
                  </Button>
                )}

                {onDeletePhoto && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onDeletePhoto(photo.id)}
                    className="h-9 w-full justify-center gap-2 border-destructive/30 text-destructive hover:bg-failed-bg"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    Delete Photo
                  </Button>
                )}

                {setCoverError && (
                  <p role="alert" className="text-xs text-destructive">
                    {setCoverError}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
