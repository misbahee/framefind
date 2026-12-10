import { create } from 'zustand'

export type UploadItemStatus =
    | 'queued'
    | 'presigning'
    | 'uploading'
    | 'confirming'
    | 'completed'
    | 'failed'

export type UploadFailureStep = 'presign' | 'upload' | 'confirm'

export interface UploadQueueItem {
    id: string
    eventId: string
    file: File
    filename: string
    fileSize: number
    status: UploadItemStatus
    photoId?: string
    failedStep?: UploadFailureStep
    error?: string
}

interface UploadQueueState {
    items: UploadQueueItem[]
    isDrawerOpen: boolean
    setDrawerOpen: (open: boolean) => void
    enqueueFiles: (eventId: string, files: File[]) => UploadQueueItem[]
    updateItem: (id: string, patch: Partial<UploadQueueItem>) => void
    clearCompleted: (eventId?: string) => void
    resetQueue: () => void
}

function createUploadItemId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID()
    }
    return `upload-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export const useUploadQueueStore = create<UploadQueueState>((set) => ({
    items: [],
    isDrawerOpen: false,

    setDrawerOpen: (open) => set({ isDrawerOpen: open }),

    enqueueFiles: (eventId, files) => {
        const newItems: UploadQueueItem[] = files.map((file) => ({
            id: createUploadItemId(),
            eventId,
            file,
            filename: file.name,
            fileSize: file.size,
            status: 'queued',
        }))

        set((state) => ({
            items: [...state.items, ...newItems],
            isDrawerOpen: newItems.length > 0 ? true : state.isDrawerOpen,
        }))

        return newItems
    },

    updateItem: (id, patch) =>
        set((state) => ({
            items: state.items.map((item) =>
                item.id === id ? { ...item, ...patch } : item,
            ),
        })),

    clearCompleted: (eventId) =>
        set((state) => ({
            items: state.items.filter((item) => {
                if (item.status !== 'completed') return true
                return eventId ? item.eventId !== eventId : false
            }),
        })),

    resetQueue: () => set({ items: [], isDrawerOpen: false }),
}))
