import { apiRequest, type GetToken } from '@/shared/api/client'
import type { PhotoResponse, PhotoUrlResponse } from './types'

export function fetchEventPhotos(
    eventId: string,
    getToken: GetToken,
): Promise<PhotoResponse[]> {
    return apiRequest<PhotoResponse[]>(
        `/events/${encodeURIComponent(eventId)}/photos`,
        getToken,
    )
}

export function fetchPhoto(
    photoId: string,
    getToken: GetToken,
): Promise<PhotoUrlResponse> {
    return apiRequest<PhotoUrlResponse>(
        `/photos/${encodeURIComponent(photoId)}`,
        getToken,
    )
}

export function deletePhoto(
    photoId: string,
    getToken: GetToken,
): Promise<void> {
    return apiRequest<void>(
        `/photos/${encodeURIComponent(photoId)}`,
        getToken,
        {
            method: 'DELETE',
        },
    )
}
