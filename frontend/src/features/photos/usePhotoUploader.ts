import { useCallback, useState } from 'react'
import { useAuth } from '@clerk/react'
import { useQueryClient } from '@tanstack/react-query'
import { getErrorMessage } from '@/shared/api/client'
import {
  confirmPhotoUpload,
  presignPhotoUpload,
  uploadPhotoToPresignedUrl,
} from './api'
import { invalidateEventQueries } from './hooks'
import {
  MAX_PHOTO_FILE_SIZE_BYTES,
  SUPPORTED_PHOTO_MIME_TYPES,
  type SupportedPhotoMimeType,
} from './types'
import {
  useUploadQueueStore,
  type UploadFailureStep,
  type UploadQueueItem,
} from './uploadStore'

export interface RejectedUploadFile {
  filename: string
  reason: string
}

function resolvePhotoMimeType(file: File): string {
  if (file.type) return file.type
  const lower = file.name.toLowerCase()
  if (lower.endsWith('.heic') || lower.endsWith('.heif')) {
    return 'image/heic'
  }
  return ''
}

export function validatePhotoFiles(files: File[]): {
  valid: File[]
  rejected: RejectedUploadFile[]
} {
  const valid: File[] = []
  const rejected: RejectedUploadFile[] = []

  for (const file of files) {
    const mimeType = resolvePhotoMimeType(file)
    if (
      !SUPPORTED_PHOTO_MIME_TYPES.includes(mimeType as SupportedPhotoMimeType)
    ) {
      rejected.push({
        filename: file.name,
        reason: 'Unsupported format. Use JPEG, PNG, WebP, or HEIC.',
      })
      continue
    }

    if (file.size <= 0 || file.size > MAX_PHOTO_FILE_SIZE_BYTES) {
      rejected.push({
        filename: file.name,
        reason: 'File must be between 1 B and 50 MB.',
      })
      continue
    }

    valid.push(file)
  }

  return { valid, rejected }
}

export function usePhotoUploader(eventId: string) {
  const { getToken } = useAuth()
  const queryClient = useQueryClient()
  const enqueueFiles = useUploadQueueStore((state) => state.enqueueFiles)
  const updateItem = useUploadQueueStore((state) => state.updateItem)
  const [validationErrors, setValidationErrors] = useState<
    RejectedUploadFile[]
  >([])

  const uploadQueuedPhoto = useCallback(
    async (item: UploadQueueItem) => {
      let step: UploadFailureStep = 'presign'
      let photoId = item.photoId

      try {
        if (item.failedStep !== 'confirm' || !photoId) {
          updateItem(item.id, {
            status: 'presigning',
            failedStep: undefined,
            error: undefined,
          })

          const contentType = resolvePhotoMimeType(
            item.file,
          ) as SupportedPhotoMimeType

          const presign = await presignPhotoUpload(
            eventId,
            {
              filename: item.filename,
              content_type: contentType,
              file_size: item.fileSize,
            },
            getToken,
          )

          photoId = presign.photo_id
          step = 'upload'
          updateItem(item.id, {
            photoId,
            status: 'uploading',
          })

          await uploadPhotoToPresignedUrl(presign.upload_url, item.file)
        }

        step = 'confirm'
        updateItem(item.id, { status: 'confirming', error: undefined })
        await confirmPhotoUpload(eventId, photoId, getToken)

        updateItem(item.id, {
          status: 'completed',
          failedStep: undefined,
          error: undefined,
        })

        await invalidateEventQueries(queryClient, eventId)
      } catch (error) {
        updateItem(item.id, {
          status: 'failed',
          failedStep: step,
          error: getErrorMessage(error, 'Photo upload failed.'),
        })
      }
    },
    [eventId, getToken, queryClient, updateItem],
  )

  const uploadFiles = useCallback(
    async (files: File[]) => {
      const { valid, rejected } = validatePhotoFiles(files)
      setValidationErrors(rejected)
      if (valid.length === 0) return

      const queuedItems = enqueueFiles(eventId, valid)
      await Promise.all(queuedItems.map((item) => uploadQueuedPhoto(item)))
    },
    [enqueueFiles, eventId, uploadQueuedPhoto],
  )

  const retryItem = useCallback(
    async (itemId: string) => {
      const item = useUploadQueueStore
        .getState()
        .items.find((entry) => entry.id === itemId)
      if (!item) return
      await uploadQueuedPhoto(item)
    },
    [uploadQueuedPhoto],
  )

  return {
    uploadFiles,
    retryItem,
    validationErrors,
    clearValidationErrors: () => setValidationErrors([]),
  }
}
