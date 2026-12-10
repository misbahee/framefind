import { CheckCircle2, Loader2, RotateCw, UploadCloud, X } from 'lucide-react'
import {
  useUploadQueueStore,
  type UploadItemStatus,
} from '@/features/photos/uploadStore'
import { Button } from '@/shared/components/ui/button'

interface UploadQueueDrawerProps {
  eventId: string
  onRetryItem: (itemId: string) => void
}

const STATUS_LABELS: Record<UploadItemStatus, string> = {
  queued: 'Queued',
  presigning: 'Preparing',
  uploading: 'Uploading',
  confirming: 'Confirming',
  completed: 'Uploaded',
  failed: 'Failed',
}

export function UploadQueueDrawer({
  eventId,
  onRetryItem,
}: UploadQueueDrawerProps) {
  const items = useUploadQueueStore((state) => state.items)
  const isDrawerOpen = useUploadQueueStore((state) => state.isDrawerOpen)
  const setDrawerOpen = useUploadQueueStore((state) => state.setDrawerOpen)
  const clearCompleted = useUploadQueueStore((state) => state.clearCompleted)

  const eventItems = items.filter((item) => item.eventId === eventId)
  if (eventItems.length === 0) return null

  const completedCount = eventItems.filter(
    (item) => item.status === 'completed',
  ).length
  const failedCount = eventItems.filter(
    (item) => item.status === 'failed',
  ).length
  const progressPercent = Math.round(
    (completedCount / eventItems.length) * 100,
  )

  if (!isDrawerOpen) {
    return (
      <div className="fixed right-4 bottom-4 z-40">
        <Button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="h-10 gap-2 rounded-full bg-primary px-4 text-xs font-medium text-white shadow-lg hover:bg-primary-hover"
        >
          <UploadCloud className="size-4" aria-hidden="true" />
          Upload Queue ({completedCount}/{eventItems.length})
        </Button>
      </div>
    )
  }

  return (
    <aside
      aria-label="Upload Queue"
      className="fixed right-4 bottom-4 z-40 flex w-[calc(100vw-2rem)] max-w-md flex-col overflow-hidden rounded-xl border border-hairline bg-surface-elevated shadow-xl"
    >
      <div className="flex items-center justify-between gap-2 border-b border-hairline px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-ink-strong">
            Upload Queue
          </h2>
          <p className="text-xs text-ink-muted">
            {completedCount} of {eventItems.length} uploaded ({progressPercent}%)
            {failedCount > 0 ? ` · ${failedCount} failed` : ''}
          </p>
        </div>

        <div className="flex items-center gap-1">
          {completedCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => clearCompleted(eventId)}
              className="h-7 px-2 text-xs text-ink-muted hover:text-ink-strong"
            >
              Clear done
            </Button>
          )}
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Minimize upload queue"
            className="rounded p-1 text-ink-muted hover:bg-[#ebe8e3] hover:text-ink-strong"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="h-1.5 w-full bg-[#ebe8e3]">
        <div
          className="h-full bg-primary transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <ul className="max-h-64 divide-y divide-hairline overflow-y-auto px-4 py-2">
        {eventItems.map((item) => {
          const isInFlight =
            item.status === 'queued' ||
            item.status === 'presigning' ||
            item.status === 'uploading' ||
            item.status === 'confirming'

          return (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-ink-strong">
                  {item.filename}
                </p>
                <p
                  className={
                    item.status === 'failed'
                      ? 'text-[11px] text-destructive'
                      : 'text-[11px] text-ink-muted'
                  }
                >
                  {item.status === 'failed' && item.error
                    ? item.error
                    : STATUS_LABELS[item.status]}
                </p>
              </div>

              {isInFlight && (
                <Loader2
                  className="size-4 shrink-0 animate-spin text-ink-muted"
                  aria-hidden="true"
                />
              )}

              {item.status === 'completed' && (
                <CheckCircle2
                  className="size-4 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
              )}

              {item.status === 'failed' && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onRetryItem(item.id)}
                  className="h-7 shrink-0 gap-1 border-hairline px-2 text-xs"
                >
                  <RotateCw className="size-3" aria-hidden="true" />
                  Retry
                </Button>
              )}
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
