import { useAuth } from '@clerk/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
    createEvent,
    deleteEvent,
    fetchEvent,
    fetchEventInvitationLink,
    fetchEvents,
    fetchInvitation,
    joinEvent,
    setEventCover,
} from './api'
import type { EventCoverRequest, EventCreateRequest } from './types'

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

export function useEvent(eventId: string | undefined) {
    const { getToken, isLoaded, isSignedIn, userId } = useAuth()

    return useQuery({
        queryKey: ['event', eventId, userId],
        queryFn: () => fetchEvent(eventId!, getToken),
        enabled: Boolean(isLoaded && isSignedIn && eventId),
        retry: false,
        refetchInterval: (query) =>
            query.state.data?.status === 'PROCESSING' ? 4000 : false,
    })
}

export function useSetEventCover(eventId: string) {
    const { getToken } = useAuth()
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (payload: EventCoverRequest) =>
            setEventCover(eventId, payload, getToken),
        onSuccess: () => {
            return Promise.all([
                queryClient.invalidateQueries({ queryKey: ['event', eventId] }),
                queryClient.invalidateQueries({ queryKey: ['events'] }),
            ])
        },
    })
}

export function useDeleteEvent() {
    const { getToken } = useAuth()
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (eventId: string) => deleteEvent(eventId, getToken),
        onSuccess: (_data, eventId) => {
            queryClient.removeQueries({ queryKey: ['event', eventId] })
            queryClient.removeQueries({ queryKey: ['event-photos', eventId] })
            return queryClient.invalidateQueries({ queryKey: ['events'] })
        },
    })
}
