import {
    apiRequest,
    uploadFileToPresignedUrl,
    type GetToken,
} from '@/shared/api/client'
import type {
    PhotoPresignRequest,
    PhotoPresignResponse,
    PhotoResponse,
    PhotoUrlResponse,
    ScanResponse,
    SearchResponse,
} from './types'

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

export function presignPhotoUpload(
    eventId: string,
    payload: PhotoPresignRequest,
    getToken: GetToken,
): Promise<PhotoPresignResponse> {
    return apiRequest<PhotoPresignResponse>(
        `/events/${encodeURIComponent(eventId)}/photos/presign`,
        getToken,
        {
            method: 'POST',
            body: JSON.stringify(payload),
        },
    )
}

export function uploadPhotoToPresignedUrl(
    uploadUrl: string,
    file: File,
    contentType?: string,
): Promise<void> {
    return uploadFileToPresignedUrl(uploadUrl, file, contentType)
}

export function confirmPhotoUpload(
    eventId: string,
    photoId: string,
    getToken: GetToken,
): Promise<PhotoResponse> {
    return apiRequest<PhotoResponse>(
        `/events/${encodeURIComponent(eventId)}/photos/${encodeURIComponent(photoId)}/confirm`,
        getToken,
        {
            method: 'POST',
        },
    )
}

export function triggerEventScan(
    eventId: string,
    retryFailed: boolean,
    getToken: GetToken,
): Promise<ScanResponse> {
    const query = retryFailed ? '?retry_failed=true' : ''
    return apiRequest<ScanResponse>(
        `/events/${encodeURIComponent(eventId)}/scan${query}`,
        getToken,
        {
            method: 'POST',
        },
    )
}

export function searchEventPhotos(
    eventId: string,
    file: File,
    getToken: GetToken,
): Promise<SearchResponse> {
    const formData = new FormData()
    formData.append('file', file)

    return apiRequest<SearchResponse>(
        `/events/${encodeURIComponent(eventId)}/search`,
        getToken,
        {
            method: 'POST',
            body: formData,
        },
    )
}
