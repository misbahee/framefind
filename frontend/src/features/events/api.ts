import { apiRequest, type GetToken } from '@/shared/api/client'
import type { EventCreateRequest, EventResponse } from './types'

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