import { useAuth } from '@clerk/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { deletePhoto, fetchEventPhotos, fetchPhoto } from './api'

export function useEventPhotos(eventId: string | undefined) {
    const { getToken, isLoaded, isSignedIn, userId } = useAuth()

    return useQuery({
        queryKey: ['event-photos', eventId, userId],
        queryFn: () => fetchEventPhotos(eventId!, getToken),
        enabled: Boolean(isLoaded && isSignedIn && eventId),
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

export function useDeletePhoto(eventId: string) {
    const { getToken } = useAuth()
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (photoId: string) => deletePhoto(photoId, getToken),
        onSuccess: (_data, photoId) => {
            queryClient.removeQueries({ queryKey: ['photo', photoId] })
            return Promise.all([
                queryClient.invalidateQueries({
                    queryKey: ['event-photos', eventId],
                }),
                queryClient.invalidateQueries({ queryKey: ['event', eventId] }),
                queryClient.invalidateQueries({ queryKey: ['events'] }),
            ])
        },
    })
}
