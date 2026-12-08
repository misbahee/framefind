import { useAuth } from '@clerk/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
    createEvent,
    fetchEventInvitationLink,
    fetchEvents,
    fetchInvitation,
    joinEvent,
} from './api'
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

export function useInvitation(invitationToken: string | undefined) {
    const { getToken, isLoaded, isSignedIn, userId } = useAuth()

    return useQuery({
        queryKey: ['invitation', invitationToken, userId],
        queryFn: () => fetchInvitation(invitationToken!, getToken),
        enabled: Boolean(isLoaded && isSignedIn && invitationToken),
        retry: false,
    })
}

export function useJoinEvent() {
    const { getToken } = useAuth()
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({
            eventId,
            invitationToken,
        }: {
            eventId: string
            invitationToken: string
        }) => joinEvent(eventId, { invitation_token: invitationToken }, getToken),
        onSuccess: (_data, variables) => {
            return Promise.all([
                queryClient.invalidateQueries({ queryKey: ['events'] }),
                queryClient.invalidateQueries({
                    queryKey: ['invitation', variables.invitationToken],
                }),
            ])
        },
    })
}

export function useEventInvitationLink(
    eventId: string | undefined,
    enabled: boolean,
) {
    const { getToken, isLoaded, isSignedIn, userId } = useAuth()

    return useQuery({
        queryKey: ['event-invitation', eventId, userId],
        queryFn: () => fetchEventInvitationLink(eventId!, getToken),
        enabled: Boolean(isLoaded && isSignedIn && eventId && enabled),
        retry: false,
    })
}