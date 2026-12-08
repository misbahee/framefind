import { useAuth } from '@clerk/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createEvent, fetchEvents } from './api'
import type { EventCreateRequest } from './types'

export function useEvents() {
    const { getToken, isLoaded, isSignedIn, userId } = useAuth()

    return useQuery({
        queryKey: ['events', userId],
        queryFn: () => fetchEvents(getToken),
        enabled: Boolean(isLoaded && isSignedIn),
    })
}

export function useCreateEvent() {
    const { getToken } = useAuth()
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (payload: EventCreateRequest) => createEvent(payload, getToken),
        onSuccess: () => {
            return queryClient.invalidateQueries({ queryKey: ['events'] })
        },
    })
}