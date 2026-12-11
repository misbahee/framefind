import type { EventStatus } from '@/features/events/types'

export type PhotoStatus =
    | 'UPLOADING'
    | 'PENDING'
    | 'PROCESSING'
    | 'COMPLETED'
    | 'FAILED'

export const SUPPORTED_PHOTO_MIME_TYPES = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/heic',
] as const

export type SupportedPhotoMimeType = (typeof SUPPORTED_PHOTO_MIME_TYPES)[number]

export const MAX_PHOTO_FILE_SIZE_BYTES = 50 * 1024 * 1024

export const MAX_SELFIE_FILE_SIZE_BYTES = 10 * 1024 * 1024

/** Resolves a photo or selfie File's MIME type, falling back to `.heic`/`.heif` extension detection. */
export function resolvePhotoMimeType(file: File): string {
    if (file.type) return file.type
    const lower = file.name.toLowerCase()
    if (lower.endsWith('.heic') || lower.endsWith('.heif')) {
        return 'image/heic'
    }
    return ''
}

export interface PhotoResponse {
    id: string
    event_id: string
    filename: string
    mime_type: string
    file_size: number
    processing_status: PhotoStatus
    url: string
}

export interface PhotoUrlResponse {
    photo_id: string
    filename: string
    mime_type: string
    url: string
    expires_in: number
}

export interface PhotoPresignRequest {
    filename: string
    content_type: SupportedPhotoMimeType
    file_size: number
}

export interface PhotoPresignResponse {
    photo_id: string
    upload_url: string
    expires_in: number
}

export interface ScanResponse {
    event_id: string
    queued_count: number
    event_status: EventStatus
}

export interface SearchMatch {
    photo_id: string
    filename: string
    similarity: number
    url: string
}

export interface SearchResponse {
    event_id: string
    match_count: number
    matches: SearchMatch[]
}
