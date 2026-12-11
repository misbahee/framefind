import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { EventWorkspaceHeader } from '@/features/events/components/EventWorkspaceHeader'
import { SetCoverModal } from '@/features/events/components/SetCoverModal'
import { ShareInvitationModal } from '@/features/events/components/ShareInvitationModal'
import {
  WorkspaceDeleteModal,
  type WorkspaceDeleteTarget,
} from '@/features/events/components/WorkspaceDeleteModal'
import { useEvent, useSetEventCover } from '@/features/events/hooks'
import { EmptyPhotosState } from '@/features/photos/components/EmptyPhotosState'
import { PhotoGrid } from '@/features/photos/components/PhotoGrid'
import { PhotoLightboxModal } from '@/features/photos/components/PhotoLightboxModal'
import { PhotoUploadDropzone } from '@/features/photos/components/PhotoUploadDropzone'
import { UploadQueueDrawer } from '@/features/photos/components/UploadQueueDrawer'
import {
  useEventPhotos,
  useTriggerEventScan,
} from '@/features/photos/hooks'
import { usePhotoUploader } from '@/features/photos/usePhotoUploader'
import { getErrorMessage } from '@/shared/api/client'
import { Button } from '@/shared/components/ui/button'

function PhotoGridSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="aspect-[4/3] animate-pulse rounded-xl border border-hairline bg-surface-elevated"
        />
      ))}
    </div>
  )
}

export function EventWorkspacePage() {
  const { eventId } = useParams<{ eventId: string }>()

  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null)
  const [isShareOpen, setIsShareOpen] = useState(false)
  const [isSetCoverOpen, setIsSetCoverOpen] = useState(false)
  const [scanFeedback, setScanFeedback] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] =
    useState<WorkspaceDeleteTarget>(null)

  const eventQuery = useEvent(eventId)
  const event = eventQuery.data
  const photosQuery = useEventPhotos(
    eventId,
    event?.status === 'PROCESSING',
  )
  const setCoverMutation = useSetEventCover(eventId ?? '')
  const scanMutation = useTriggerEventScan(eventId ?? '')
  const {
    uploadFiles,
    retryItem,
    validationErrors,
    clearValidationErrors,
  } = usePhotoUploader(eventId ?? '')

  const photos = photosQuery.data ?? []
  let pendingPhotosCount = 0
  let failedPhotosCount = 0
  for (const photo of photos) {
    if (photo.processing_status === 'PENDING') pendingPhotosCount += 1
    else if (photo.processing_status === 'FAILED') failedPhotosCount += 1
  }

  function handleTriggerScan(retryFailed: boolean) {
    setScanFeedback(null)
    scanMutation.mutate(retryFailed, {
      onSuccess: (result) => {
        setScanFeedback(
          `Queued ${result.queued_count} ${result.queued_count === 1 ? 'Photo' : 'Photos'} for face scanning.`,
        )
      },
    })
  }

  const selectedPhotoIndex = selectedPhotoId
    ? photos.findIndex((p) => p.id === selectedPhotoId)
    : -1
  const selectedPhoto =
    selectedPhotoIndex >= 0 ? photos[selectedPhotoIndex] : null

  if (eventQuery.isPending) {
    return (
      <main className="min-h-screen bg-auth-canvas px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-6">
          <div className="h-5 w-24 animate-pulse rounded bg-[#ebe8e3]" />
          <div className="h-44 animate-pulse rounded-xl border border-hairline bg-surface-elevated" />
          <PhotoGridSkeleton />
        </div>
      </main>
    )
  }

  if (eventQuery.isError || !event) {
    return (
      <main className="min-h-screen bg-auth-canvas px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-lg flex-col items-center rounded-xl border border-hairline bg-surface-elevated p-8 text-center">
          <h1 className="font-serif text-2xl font-medium text-ink-strong">
            Unable to load Event
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            {getErrorMessage(
              eventQuery.error,
              'This Event could not be found or you do not have access.',
            )}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => void eventQuery.refetch()}
            >
              Try Again
            </Button>
            <Link
              to="/events"
              className="inline-flex h-9 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
            >
              Back to Events
            </Link>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-auth-canvas px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-8">
        <EventWorkspaceHeader
          event={event}
          photosCount={photos.length}
          scan={
            event.is_organizer
              ? {
                  pendingPhotosCount,
                  failedPhotosCount,
                  isScanning: scanMutation.isPending,
                  scanFeedback,
                  scanError: scanMutation.isError
                    ? getErrorMessage(
                        scanMutation.error,
                        'Failed to start face scan.',
                      )
                    : null,
                  onScanClick: () => handleTriggerScan(false),
                  onRetryFailedClick: () => handleTriggerScan(true),
                }
              : undefined
          }
          onShareClick={
            event.is_organizer ? () => setIsShareOpen(true) : undefined
          }
          onSetCoverClick={
            event.is_organizer ? () => setIsSetCoverOpen(true) : undefined
          }
          onDeleteEventClick={
            event.is_organizer
              ? () => setDeleteTarget({ type: 'event' })
              : undefined
          }
        />

        {event.is_organizer && (
          <PhotoUploadDropzone
            onFilesSelected={(files) => void uploadFiles(files)}
            validationErrors={validationErrors}
            onDismissErrors={clearValidationErrors}
          />
        )}

        {photosQuery.isPending ? (
          <PhotoGridSkeleton />
        ) : photosQuery.isError ? (
          <div className="rounded-xl border border-destructive/30 bg-failed-bg p-6 text-center">
            <p className="text-sm text-destructive">
              {getErrorMessage(
                photosQuery.error,
                'Failed to load Event Photos.',
              )}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => void photosQuery.refetch()}
              className="mt-3"
            >
              Retry
            </Button>
          </div>
        ) : photos.length === 0 ? (
          <EmptyPhotosState isOrganizer={event.is_organizer} />
        ) : (
          <PhotoGrid
            photos={photos}
            coverPhotoId={event.cover_photo_id}
            onSelectPhoto={setSelectedPhotoId}
          />
        )}
      </div>

      <PhotoLightboxModal
        photo={selectedPhoto}
        open={Boolean(selectedPhoto)}
        onOpenChange={(open) => {
          if (!open) {
            setCoverMutation.reset()
            setSelectedPhotoId(null)
          }
        }}
        isOrganizer={event.is_organizer}
        isCover={selectedPhoto?.id === event.cover_photo_id}
        isSettingCover={setCoverMutation.isPending}
        setCoverError={
          setCoverMutation.isError
            ? getErrorMessage(
                setCoverMutation.error,
                'Failed to update Event cover.',
              )
            : null
        }
        onSetCover={(photoId) => setCoverMutation.mutate({ photo_id: photoId })}
        onDeletePhoto={(photoId) => setDeleteTarget({ type: 'photo', photoId })}
        hasPrev={selectedPhotoIndex > 0}
        hasNext={
          selectedPhotoIndex >= 0 && selectedPhotoIndex < photos.length - 1
        }
        onPrev={() => {
          if (selectedPhotoIndex > 0) {
            setCoverMutation.reset()
            setSelectedPhotoId(photos[selectedPhotoIndex - 1].id)
          }
        }}
        onNext={() => {
          if (selectedPhotoIndex < photos.length - 1) {
            setCoverMutation.reset()
            setSelectedPhotoId(photos[selectedPhotoIndex + 1].id)
          }
        }}
      />

      {event.is_organizer && (
        <>
          <ShareInvitationModal
            eventId={event.id}
            open={isShareOpen}
            onOpenChange={setIsShareOpen}
          />

          <SetCoverModal
            eventId={event.id}
            photos={photos}
            currentCoverPhotoId={event.cover_photo_id}
            open={isSetCoverOpen}
            onOpenChange={setIsSetCoverOpen}
          />

          <UploadQueueDrawer
            eventId={event.id}
            onRetryItem={(itemId) => void retryItem(itemId)}
          />
        </>
      )}

      <WorkspaceDeleteModal
        eventId={event.id}
        eventName={event.name}
        photos={photos}
        target={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onPhotoDeleted={(deletedId) => {
          if (selectedPhotoId === deletedId) {
            setSelectedPhotoId(null)
          }
        }}
      />
    </main>
  )
}
