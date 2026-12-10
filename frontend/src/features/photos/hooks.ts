import { useCallback, useState } from 'react'
import { useAuth } from '@clerk/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getErrorMessage, uploadFileToPresignedUrl } from '@/shared/api/client'
import {
    confirmPhotoUpload,
    deletePhoto,
    fetchEventPhotos,
    fetchPhoto,
    presignPhotoUpload,
    triggerEventScan,
} from './api'
import {
    MAX_PHOTO_FILE_SIZE_BYTES,
    SUPPORTED_PHOTO_MIME_TYPES,
    type PhotoResponse,
    type SupportedPhotoMimeType,
} from './types'
import {
    useUploadQueueStore,
    type UploadFailureStep,
    type UploadQueueItem,
} from './uploadStore'

export function useEventPhotos(
    eventId: string | undefined,
    isEventProcessing = false,
) {
    const { getToken, isLoaded, isSignedIn, userId } = useAuth()

    return useQuery({
        queryKey: ['event-photos', eventId, userId],
        queryFn: () => fetchEventPhotos(eventId!, getToken),
        enabled: Boolean(isLoaded && isSignedIn && eventId),
        refetchInterval: (query) => {
            const hasProcessingPhoto =
                query.state.data?.some(
                    (photo: PhotoResponse) =>
                        photo.processing_status === 'PROCESSING',
                ) ?? false
            return isEventProcessing || hasProcessingPhoto ? 4000 : false
        },
    })
}

export function usePhoto(photoId: string | null | undefined) {
    const { getToken, isLoaded, isSignedIn, userId } = useAuth()

    return useQuery({
        queryKey: ['photo', photoId, userId],
        queryFn: () => fetchPhoto(photoId!, getToken),
        enabled: Boolean(isLoaded && isSignedIn && photoId),
    })
}

function invalidateEventQueries(
    queryClient: ReturnType<typeof useQueryClient>,
    eventId: string,
) {
    return Promise.all([
        queryClient.invalidateQueries({
            queryKey: ['event-photos', eventId],
        }),
        queryClient.invalidateQueries({ queryKey: ['event', eventId] }),
        queryClient.invalidateQueries({ queryKey: ['events'] }),
    ])
}

export function useDeletePhoto(eventId: string) {
    const { getToken } = useAuth()
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (photoId: string) => deletePhoto(photoId, getToken),
        onSuccess: (_data, photoId) => {
            queryClient.removeQueries({ queryKey: ['photo', photoId] })
            return invalidateEventQueries(queryClient, eventId)
        },
    })
}

export function useTriggerEventScan(eventId: string) {
    const { getToken } = useAuth()
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (retryFailed: boolean = false) =>
            triggerEventScan(eventId, retryFailed, getToken),
        onSuccess: () => invalidateEventQueries(queryClient, eventId),
    })
}

export interface RejectedUploadFile {
    filename: string
    reason: string
}

export function validatePhotoFiles(files: File[]): {
    valid: File[]
    rejected: RejectedUploadFile[]
} {
    const valid: File[] = []
    const rejected: RejectedUploadFile[] = []

    for (const file of files) {
        if (
            !SUPPORTED_PHOTO_MIME_TYPES.includes(
                file.type as SupportedPhotoMimeType,
            )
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

    const runItem = useCallback(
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

                    const presign = await presignPhotoUpload(
                        eventId,
                        {
                            filename: item.filename,
                            content_type: item.file.type as SupportedPhotoMimeType,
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

                    await uploadFileToPresignedUrl(presign.upload_url, item.file)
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
            await Promise.all(queuedItems.map((item) => runItem(item)))
        },
        [enqueueFiles, eventId, runItem],
    )

    const retryItem = useCallback(
        async (itemId: string) => {
            const item = useUploadQueueStore
                .getState()
                .items.find((entry) => entry.id === itemId)
            if (!item) return
            await runItem(item)
        },
        [runItem],
    )

    return {
        uploadFiles,
        retryItem,
        validationErrors,
        clearValidationErrors: () => setValidationErrors([]),
    }
}
