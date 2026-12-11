export class ApiError extends Error {
    readonly status: number
    readonly detail: string

    constructor(status: number, detail: string) {
        super(detail)
        this.name = 'ApiError'
        this.status = status
        this.detail = detail
    }
}

export type GetToken = () => Promise<string | null>

export function getErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof ApiError) {
        return error.detail
    }
    if (error instanceof Error && error.message) {
        return error.message
    }
    return fallback
}

const API_BASE = '/api/v1'

function getApiBase(): string {
    const rawOrigin = import.meta.env.VITE_API_BASE_URL
    const origin = typeof rawOrigin === 'string' ? rawOrigin.trim().replace(/\/+$/, '') : ''
    return origin ? `${origin}${API_BASE}` : API_BASE
}

export async function apiRequest<T>(
    path: string,
    getToken: GetToken,
    init: RequestInit = {},
): Promise<T> {
    const token = await getToken()
    const headers = new Headers(init.headers)
    const strippedPath = path.startsWith(API_BASE)
        ? path.slice(API_BASE.length)
        : path
    const normalizedPath = strippedPath && !strippedPath.startsWith('/')
        ? `/${strippedPath}`
        : strippedPath

    if (token) {
        headers.set('Authorization', `Bearer ${token}`)
    }

    if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json')
    }

    const response = await fetch(`${getApiBase()}${normalizedPath}`, {
        ...init,
        headers,
    })

    if (!response.ok) {
        let detail = response.statusText || 'Request failed'
        try {
            const data = (await response.json()) as { detail?: unknown }
            if (typeof data.detail === 'string') {
                detail = data.detail
            } else if (Array.isArray(data.detail)) {
                const messages = data.detail
                    .map((item) =>
                        typeof item === 'object' &&
                        item !== null &&
                        'msg' in item &&
                        typeof item.msg === 'string'
                            ? item.msg
                            : null,
                    )
                    .filter((msg): msg is string => msg !== null)
                if (messages.length > 0) {
                    detail = messages.join('; ')
                }
            }
        } catch {
            // Non-JSON error body; keep statusText fallback.
        }
        throw new ApiError(response.status, detail)
    }

    if (response.status === 204) {
        return undefined as T
    }

    return (await response.json()) as T
}

export async function uploadFileToPresignedUrl(
    uploadUrl: string,
    file: File,
    contentType?: string,
): Promise<void> {
    const response = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
            'Content-Type': contentType || file.type || 'application/octet-stream',
        },
        body: file,
    })

    if (!response.ok) {
        throw new Error(`Upload failed with status ${response.status}`)
    }
}