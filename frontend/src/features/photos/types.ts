export type PhotoStatus =
    | 'UPLOADING'
    | 'PENDING'
    | 'PROCESSING'
    | 'COMPLETED'
    | 'FAILED'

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
