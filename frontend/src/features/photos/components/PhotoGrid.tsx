import { useState } from 'react'
import { Maximize2, Star } from 'lucide-react'
import { StatusPill } from '@/shared/components/StatusPill'
import { Badge } from '@/shared/components/ui/badge'
import { cn } from '@/shared/utils/cn'
import type { PhotoResponse, PhotoStatus } from '../types'

interface PhotoGridProps {
  photos: PhotoResponse[]
  coverPhotoId: string | null
  onSelectPhoto: (photoId: string) => void
}

const PHOTO_STATUS_FILTERS: readonly ('ALL' | PhotoStatus)[] = [
  'ALL',
  'UPLOADING',
  'PENDING',
  'PROCESSING',
  'COMPLETED',
  'FAILED',
]

export function PhotoGrid({
  photos,
  coverPhotoId,
  onSelectPhoto,
}: PhotoGridProps) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | PhotoStatus>('ALL')

  const filteredPhotos =
    statusFilter === 'ALL'
      ? photos
      : photos.filter((photo) => photo.processing_status === statusFilter)

  return (
    <section aria-labelledby="event-photos-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="event-photos-heading"
          className="font-serif text-xl font-medium text-ink-strong"
        >
          Event Photos ({photos.length})
        </h2>
        <span className="text-xs text-ink-muted">
          Showing {filteredPhotos.length} of {photos.length}
        </span>
      </div>

      <div
        role="group"
        aria-label="Filter Photos by status"
        className="flex flex-wrap items-center gap-2"
      >
        {PHOTO_STATUS_FILTERS.map((status) => {
          const count =
            status === 'ALL'
              ? photos.length
              : photos.filter((photo) => photo.processing_status === status)
                  .length
          const isActive = statusFilter === status

          return (
            <button
              key={status}
              type="button"
              aria-pressed={isActive}
              onClick={() => setStatusFilter(status)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                isActive
                  ? 'border-primary bg-primary text-white'
                  : 'border-hairline bg-surface-elevated text-ink-muted hover:text-ink-strong',
              )}
            >
              <span>{status === 'ALL' ? 'All' : status}</span>{' '}
              <span className={isActive ? 'text-white/80' : 'text-ink-muted'}>
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {filteredPhotos.length === 0 ? (
        <div className="rounded-xl border border-hairline bg-surface-elevated p-8 text-center">
          <p className="text-sm text-ink-muted">
            No Photos with status {statusFilter}.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredPhotos.map((photo) => {
            const isCover = photo.id === coverPhotoId

            return (
              <article
                key={photo.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-hairline bg-surface-elevated transition-shadow hover:shadow-md"
              >
                <button
                  type="button"
                  onClick={() => onSelectPhoto(photo.id)}
                  aria-label={`Open ${photo.filename}`}
                  className="relative aspect-[4/3] w-full overflow-hidden bg-[#f0ede9] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <img
                    src={photo.url}
                    alt={photo.filename}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />

                  {isCover && (
                    <Badge className="absolute top-2.5 left-2.5 gap-1 bg-primary/90 px-2 py-0.5 text-[11px] font-medium text-white">
                      <Star className="size-3 fill-current" aria-hidden="true" />
                      Cover
                    </Badge>
                  )}

                  <div className="absolute top-2.5 right-2.5">
                    <StatusPill status={photo.processing_status} />
                  </div>
                </button>

                <div className="flex items-center justify-between gap-2 border-t border-hairline px-3.5 py-2.5">
                  <span className="truncate text-xs font-medium text-ink-muted">
                    {photo.filename}
                  </span>

                  <button
                    type="button"
                    onClick={() => onSelectPhoto(photo.id)}
                    aria-label={`View ${photo.filename} details`}
                    className="shrink-0 rounded p-1 text-ink-muted transition-colors hover:bg-[#ebe8e3] hover:text-ink-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <Maximize2 className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
