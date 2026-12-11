import { useEffect, useRef } from 'react'
import { useAuth } from '@clerk/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '@/shared/api/client'
import {
    deletePhoto,
    fetchEventPhotos,
    fetchPhoto,
    searchEventPhotos,
    triggerEventScan,
} from './api'
import { useSearchStore } from './searchStore'
import type { PhotoResponse } from './types'

export function useEventPhotos(
    eventId: string | undefined,
    isEventProcessing = false,
) {
    const { getToken, isLoaded, isSignedIn, userId } = useAuth()
    const queryClient = useQueryClient()
    const wasProcessingRef = useRef(false)

    const query = useQuery({
        queryKey: ['event-photos', eventId, userId],
        queryFn: () => fetchEventPhotos(eventId!, getToken),
        enabled: Boolean(isLoaded && isSignedIn && eventId),
        refetchInterval: (q) => {
            const hasProcessingPhoto =
                q.state.data?.some(
                    (photo: PhotoResponse) =>
                        photo.processing_status === 'PROCESSING',
                ) ?? false
            return isEventProcessing || hasProcessingPhoto ? 4000 : false
        },
    })

    const hasProcessingPhoto =
        query.data?.some((photo) => photo.processing_status === 'PROCESSING') ??
        false

    useEffect(() => {
        if (!eventId || query.dataUpdatedAt === 0) return

        // When the Event itself is already READY, keep Event metadata in sync
        // with Photo processing polls and once processing settles.
        if (!isEventProcessing && wasProcessingRef.current) {
            void queryClient.invalidateQueries({ queryKey: ['event', eventId] })
        }
        wasProcessingRef.current = hasProcessingPhoto
    }, [
        eventId,
        hasProcessingPhoto,
        isEventProcessing,
        query.dataUpdatedAt,
        queryClient,
    ])

    return query
}

export function usePhoto(photoId: string | null | undefined) {
    const { getToken, isLoaded, isSignedIn, userId } = useAuth()

    return useQuery({
        queryKey: ['photo', photoId, userId],
        queryFn: () => fetchPhoto(photoId!, getToken),
        enabled: Boolean(isLoaded && isSignedIn && photoId),
    })
}

export function invalidateEventQueries(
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

export function useSelfieSearch(eventId: string) {
    const { getToken } = useAuth()
    const queryClient = useQueryClient()
    const setSearchResult = useSearchStore((state) => state.setSearchResult)

    return useMutation({
        mutationFn: (file: File) => searchEventPhotos(eventId, file, getToken),
        onSuccess: (result) => {
            setSearchResult(eventId, result)
        },
        onError: (error) => {
            if (error instanceof ApiError && error.status === 409) {
                void queryClient.invalidateQueries({ queryKey: ['event', eventId] })
            }
        },
    })
}
