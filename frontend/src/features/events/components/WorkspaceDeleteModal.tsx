import { useNavigate } from 'react-router-dom'
import { useDeleteEvent } from '@/features/events/hooks'
import { useDeletePhoto } from '@/features/photos/hooks'
import type { PhotoResponse } from '@/features/photos/types'
import { getErrorMessage } from '@/shared/api/client'
import { ConfirmDeleteModal } from '@/shared/components/ConfirmDeleteModal'

export type WorkspaceDeleteTarget =
  | { type: 'event' }
  | { type: 'photo'; photoId: string }
  | null

interface WorkspaceDeleteModalProps {
  eventId: string
  eventName: string
  photos: PhotoResponse[]
  target: WorkspaceDeleteTarget
  onClose: () => void
  onPhotoDeleted?: (photoId: string) => void
}

function isLastCompletedPhoto(
  photos: PhotoResponse[],
  targetPhoto: PhotoResponse | null,
): boolean {
  if (targetPhoto?.processing_status !== 'COMPLETED') return false
  const completedCount = photos.filter(
    (photo) => photo.processing_status === 'COMPLETED',
  ).length
  return completedCount <= 1
}

export function WorkspaceDeleteModal({
  eventId,
  eventName,
  photos,
  target,
  onClose,
  onPhotoDeleted,
}: WorkspaceDeleteModalProps) {
  const navigate = useNavigate()
  const deleteEventMutation = useDeleteEvent()
  const deletePhotoMutation = useDeletePhoto(eventId)

  const targetPhoto =
    target?.type === 'photo'
      ? (photos.find((photo) => photo.id === target.photoId) ?? null)
      : null

  const activeMutation =
    target?.type === 'event' ? deleteEventMutation : deletePhotoMutation

  function handleOpenChange(open: boolean) {
    if (!open) {
      deleteEventMutation.reset()
      deletePhotoMutation.reset()
      onClose()
    }
  }

  function handleConfirm() {
    if (!target) return

    if (target.type === 'event') {
      deleteEventMutation.mutate(eventId, {
        onSuccess: () => {
          onClose()
          navigate('/events', { replace: true })
        },
      })
      return
    }

    const deletedId = target.photoId
    deletePhotoMutation.mutate(deletedId, {
      onSuccess: () => {
        onClose()
        onPhotoDeleted?.(deletedId)
      },
    })
  }

  const isEventDelete = target?.type === 'event'
  const lastCompleted = isLastCompletedPhoto(photos, targetPhoto)

  return (
    <ConfirmDeleteModal
      open={Boolean(target)}
      onOpenChange={handleOpenChange}
      title={isEventDelete ? 'Delete Event?' : 'Delete Photo?'}
      description={
        isEventDelete
          ? `Are you sure you want to permanently delete "${eventName}"?`
          : `Are you sure you want to delete "${targetPhoto?.filename ?? 'this Photo'}"?`
      }
      warningText={
        isEventDelete
          ? 'This permanently removes the Event, all Photos, face embeddings, and S3 objects. This action cannot be undone.'
          : lastCompleted
            ? 'This is the last COMPLETED Photo in this Event. Deleting it will revert the Event status back to CREATED and permanently remove the Photo and its S3 object.'
            : 'This permanently removes the Photo, its face embeddings, and its S3 object.'
      }
      confirmLabel={isEventDelete ? 'Delete Event' : 'Delete Photo'}
      isPending={activeMutation.isPending}
      errorMessage={
        activeMutation.isError
          ? getErrorMessage(
              activeMutation.error,
              'Deletion failed. Please try again.',
            )
          : null
      }
      onConfirm={handleConfirm}
    />
  )
}
