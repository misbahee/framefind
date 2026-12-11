import { useState } from 'react'
import { Check } from 'lucide-react'
import type { PhotoResponse } from '@/features/photos/types'
import { getErrorMessage } from '@/shared/api/client'
import { StatusPill } from '@/shared/components/StatusPill'
import { Button } from '@/shared/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog'
import { cn } from '@/shared/utils/cn'
import { useSetEventCover } from '../hooks'

interface SetCoverModalProps {
  eventId: string
  photos: PhotoResponse[]
  currentCoverPhotoId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

function SetCoverDialogContent({
  eventId,
  photos,
  currentCoverPhotoId,
  onOpenChange,
}: Omit<SetCoverModalProps, 'open'>) {
  const [selectedId, setSelectedId] = useState<string | null>(
    currentCoverPhotoId,
  )
  const mutation = useSetEventCover(eventId)

  function handleSave() {
    const targetId = selectedId ?? currentCoverPhotoId
    if (!targetId) return
    mutation.mutate(
      { photo_id: targetId },
      {
        onSuccess: () => {
          onOpenChange(false)
        },
      },
    )
  }

  const effectiveSelectedId = selectedId ?? currentCoverPhotoId

  return (
    <DialogContent className="max-h-[90dvh] w-full max-w-[calc(100%-1.5rem)] overflow-y-auto sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle className="font-serif text-2xl font-medium text-ink-strong">
          Set Event Cover
        </DialogTitle>
        <DialogDescription className="text-sm text-ink-muted">
          Choose a confirmed Photo to represent this Event in the Events Hub and
          workspace header. Photos still uploading cannot be selected.
        </DialogDescription>
      </DialogHeader>

      {photos.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-muted">
          No Photos available to set as cover.
        </p>
      ) : (
        <div className="grid max-h-[50dvh] grid-cols-2 gap-3 overflow-y-auto py-1 sm:grid-cols-3">
          {photos.map((photo) => {
            const isUploading = photo.processing_status === 'UPLOADING'
            const isSelected = photo.id === effectiveSelectedId

            return (
              <button
                key={photo.id}
                type="button"
                disabled={isUploading}
                aria-pressed={isSelected}
                aria-label={`Select ${photo.filename} as cover`}
                onClick={() => setSelectedId(photo.id)}
                className={cn(
                  'group relative flex flex-col overflow-hidden rounded-lg border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  isSelected
                    ? 'border-primary ring-2 ring-primary'
                    : 'border-hairline hover:border-ink-muted',
                  isUploading && 'cursor-not-allowed opacity-50',
                )}
              >
                <div className="relative aspect-[4/3] w-full bg-[#f0ede9]">
                  <img
                    src={photo.url}
                    alt={photo.filename}
                    className="h-full w-full object-cover"
                  />
                  {isSelected && (
                    <span className="absolute top-2 right-2 flex size-6 items-center justify-center rounded-full bg-primary text-white shadow">
                      <Check className="size-3.5" aria-hidden="true" />
                    </span>
                  )}
                  {isUploading && (
                    <div className="absolute bottom-2 left-2">
                      <StatusPill status={photo.processing_status} />
                    </div>
                  )}
                </div>
                <span className="truncate px-2.5 py-2 text-xs font-medium text-ink-muted">
                  {photo.filename}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {mutation.isError && (
        <p role="alert" className="text-sm text-destructive">
          {getErrorMessage(mutation.error, 'Failed to update Event cover.')}
        </p>
      )}

      <DialogFooter className="gap-2 sm:justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
          disabled={mutation.isPending}
        >
          Cancel
        </Button>
        <Button
          type="button"
          disabled={!effectiveSelectedId || mutation.isPending}
          onClick={handleSave}
          className="bg-primary text-white hover:bg-primary-hover"
        >
          {mutation.isPending ? 'Saving...' : 'Save Cover'}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

export function SetCoverModal({
  open,
  onOpenChange,
  ...props
}: SetCoverModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && <SetCoverDialogContent onOpenChange={onOpenChange} {...props} />}
    </Dialog>
  )
}
