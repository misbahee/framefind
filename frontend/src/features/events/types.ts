export type EventStatus = 'CREATED' | 'PROCESSING' | 'READY'

export type EventFilter = 'all' | 'organized' | 'joined'

export const EVENT_FILTER_META: Record<
    EventFilter,
    { sidebar: string; tab: string }
> = {
    all: { sidebar: 'All Events', tab: 'All' },
    organized: { sidebar: 'Organized', tab: 'Organized' },
    joined: { sidebar: 'Joined', tab: 'Joined' },
}

export interface EventResponse {
    id: string
    name: string
    date: string
    location: string | null
    description: string | null
    cover_photo_id: string | null
    cover_url: string | null
    invitation_token: string
    status: EventStatus
    is_organizer: boolean
}

export interface EventCreateRequest {
    name: string
    date: string
    location?: string | null
    description?: string | null
}

export interface InvitationResponse {
    event_id: string
    event_name: string
    date: string
    location: string | null
    description: string | null
    already_joined: boolean
}

export interface InvitationLinkResponse {
    invitation_token: string
    invitation_url: string
}

export interface EventJoinRequest {
    invitation_token: string
}

export interface EventJoinResponse {
    message: string
    event_id: string
}

export interface EventCoverRequest {
    photo_id: string
}
