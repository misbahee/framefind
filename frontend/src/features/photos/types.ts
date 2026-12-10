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
