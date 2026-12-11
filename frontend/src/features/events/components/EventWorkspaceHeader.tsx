import {
  ArrowLeft,
  Calendar,
  Camera,
  ImagePlus,
  MapPin,
  RotateCw,
  ScanFace,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { StatusPill } from '@/shared/components/StatusPill'
import { Badge } from '@/shared/components/ui/badge'
import { Button } from '@/shared/components/ui/button'
import { formatEventDate } from '@/shared/utils/date'
import type { EventResponse } from '../types'

export interface EventWorkspaceScanProps {
  pendingPhotosCount: number
  failedPhotosCount: number
  isScanning: boolean
  scanFeedback: string | null
  scanError: string | null
  onScanClick: () => void
  onRetryFailedClick: () => void
}

interface EventWorkspaceHeaderProps {
  event: EventResponse
  photosCount: number
  scan?: EventWorkspaceScanProps
  onShareClick?: () => void
  onSetCoverClick?: () => void
  onDeleteEventClick?: () => void
}

export function EventWorkspaceHeader({
  event,
  photosCount,
  scan,
  onShareClick,
  onSetCoverClick,
  onDeleteEventClick,
}: EventWorkspaceHeaderProps) {
  const pendingPhotosCount = scan?.pendingPhotosCount ?? 0
  const failedPhotosCount = scan?.failedPhotosCount ?? 0
  const isScanning = scan?.isScanning ?? false
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <Link
          to="/events"
          className="inline-flex items-center gap-2 text-sm font-medium text-ink-muted transition-colors hover:text-ink-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          All Events
        </Link>
      </div>

      <section className="rounded-xl border border-hairline bg-surface-elevated p-4 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center min-w-0">
            <div className="aspect-video w-full shrink-0 overflow-hidden rounded-lg bg-[#f0ede9] sm:w-44 md:w-52">
              {event.cover_url ? (
                <img
                  src={event.cover_url}
                  alt={`${event.name} cover`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 px-3 text-center">
                  <Camera className="size-7 text-ink-muted" aria-hidden="true" />
                  <span className="text-[11px] font-medium text-ink-muted">
                    No cover photo yet
                  </span>
                </div>
              )}
            </div>

            <div className="flex min-w-0 flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="outline"
                  className="h-auto border-hairline px-2 py-0.5 text-[11px] font-medium tracking-[0.55px] uppercase text-ink-muted"
                >
                  {event.is_organizer ? 'ORGANIZER' : 'PARTICIPANT'}
                </Badge>
                <StatusPill status={event.status} />
              </div>

              <h1 className="font-serif text-2xl font-medium tracking-tight text-ink-strong sm:text-3xl">
                {event.name}
              </h1>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="size-4 shrink-0" aria-hidden="true" />
                  {formatEventDate(event.date)}
                </span>

                {event.location && (
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <MapPin className="size-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{event.location}</span>
                  </span>
                )}
              </div>

              {event.description && (
                <p className="mt-1 max-w-2xl text-sm leading-5 text-ink-muted">
                  {event.description}
                </p>
              )}
            </div>
          </div>

          {event.is_organizer && (
            <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end">
              {scan && (
                <Button
                  type="button"
                  disabled={isScanning || pendingPhotosCount === 0}
                  onClick={scan.onScanClick}
                  className="h-9 gap-1.5 bg-primary text-white hover:bg-primary-hover disabled:opacity-50"
                >
                  <Sparkles className="size-4" aria-hidden="true" />
                  {isScanning ? 'Starting Scan...' : 'Start Scanning'}
                </Button>
              )}

              {scan && failedPhotosCount > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isScanning}
                  onClick={scan.onRetryFailedClick}
                  className="h-9 gap-1.5 border-hairline bg-surface text-ink-strong hover:bg-[#ebe8e3]"
                >
                  <RotateCw className="size-4" aria-hidden="true" />
                  Retry Failed ({failedPhotosCount})
                </Button>
              )}

              {onShareClick && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={onShareClick}
                  className="h-9 gap-1.5 border-hairline bg-surface text-ink-strong hover:bg-[#ebe8e3]"
                >
                  <Share2 className="size-4" aria-hidden="true" />
                  Share
                </Button>
              )}

              {onSetCoverClick && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={photosCount === 0}
                  onClick={onSetCoverClick}
                  className="h-9 gap-1.5 border-hairline bg-surface text-ink-strong hover:bg-[#ebe8e3]"
                >
                  <ImagePlus className="size-4" aria-hidden="true" />
                  Set Cover
                </Button>
              )}

              {onDeleteEventClick && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={onDeleteEventClick}
                  className="h-9 gap-1.5 border-destructive/30 text-destructive hover:bg-failed-bg"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  Delete Event
                </Button>
              )}
            </div>
          )}
        </div>

        {scan?.scanFeedback && (
          <p
            role="status"
            className="mt-4 rounded-lg border border-hairline bg-surface px-3.5 py-2 text-xs font-medium text-ink-strong"
          >
            {scan.scanFeedback}
          </p>
        )}

        {scan?.scanError && (
          <p
            role="alert"
            className="mt-4 rounded-lg border border-destructive/30 bg-failed-bg px-3.5 py-2 text-xs font-medium text-destructive"
          >
            {scan.scanError}
          </p>
        )}
      </section>

      <section className="flex flex-col justify-between gap-4 rounded-xl border border-hairline bg-surface-elevated p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="flex items-start gap-3.5 sm:items-center">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-ink-strong">
            <ScanFace className="size-5" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-0.5">
            <h2 className="font-serif text-lg font-medium text-ink-strong">
              Find every Photo you&apos;re in
            </h2>
            <p className="text-sm text-ink-muted">
              Take or upload an ephemeral Selfie to locate your
              moments—processed strictly in memory, never stored.
            </p>
            <p className="mt-1 text-xs font-medium text-ink-muted">
              Selfie search is coming soon.
            </p>
          </div>
        </div>

        <Button
          type="button"
          disabled
          className="h-10 shrink-0 rounded-lg bg-primary px-5 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50"
        >
          Search with Selfie →
        </Button>
      </section>
    </div>
  )
}
