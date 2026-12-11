import { apiRequest, type GetToken } from '@/shared/api/client'
import type {
    EventCoverRequest,
    EventCreateRequest,
    EventJoinRequest,
    EventJoinResponse,
    EventResponse,
    InvitationLinkResponse,
    InvitationResponse,
} from './types'

export function fetchEvents(getToken: GetToken): Promise<EventResponse[]> {
    return apiRequest<EventResponse[]>('/events', getToken)
}

export function createEvent(
    payload: EventCreateRequest,
    getToken: GetToken,
): Promise<EventResponse> {
    return apiRequest<EventResponse>('/events', getToken, {
        method: 'POST',
        body: JSON.stringify(payload),
    })
}

export function fetchInvitation(
    invitationToken: string,
    getToken: GetToken,
): Promise<InvitationResponse> {
    return apiRequest<InvitationResponse>(
        `/invitations/${encodeURIComponent(invitationToken)}`,
        getToken,
    )
}

export function joinEvent(
    eventId: string,
    payload: EventJoinRequest,
    getToken: GetToken,
): Promise<EventJoinResponse> {
    return apiRequest<EventJoinResponse>(
        `/events/${encodeURIComponent(eventId)}/join`,
        getToken,
        {
            method: 'POST',
            body: JSON.stringify(payload),
        },
    )
}

export function fetchEventInvitationLink(
    eventId: string,
    getToken: GetToken,
): Promise<InvitationLinkResponse> {
    return apiRequest<InvitationLinkResponse>(
        `/events/${encodeURIComponent(eventId)}/invitation`,
        getToken,
    )
}

export function fetchEvent(
    eventId: string,
    getToken: GetToken,
): Promise<EventResponse> {
    return apiRequest<EventResponse>(
        `/events/${encodeURIComponent(eventId)}`,
        getToken,
    )
}

export function setEventCover(
    eventId: string,
    payload: EventCoverRequest,
    getToken: GetToken,
): Promise<EventResponse> {
    return apiRequest<EventResponse>(
        `/events/${encodeURIComponent(eventId)}/cover`,
        getToken,
        {
            method: 'PATCH',
            body: JSON.stringify(payload),
        },
    )
}

export function deleteEvent(
    eventId: string,
    getToken: GetToken,
): Promise<void> {
    return apiRequest<void>(
        `/events/${encodeURIComponent(eventId)}`,
        getToken,
        {
            method: 'DELETE',
        },
    )
}