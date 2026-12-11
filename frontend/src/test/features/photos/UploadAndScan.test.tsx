import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '@/app/routes/AppRoutes'
import type { EventResponse } from '@/features/events/types'
import type { PhotoResponse } from '@/features/photos/types'
import { useUploadQueueStore } from '@/features/photos/uploadStore'
import {
  createMockAuthState,
  resetMockAuthState,
} from '@/test/clerkMock'
import { mswServer } from '@/test/mswServer'

const { mockAuthState } = vi.hoisted(() => ({
  mockAuthState: {
    isLoaded: true,
    isSignedIn: true,
    userId: 'user_test_123' as string | null,
    getToken: undefined as unknown as ReturnType<
      typeof createMockAuthState
    >['getToken'],
    signOut: undefined as unknown as ReturnType<
      typeof createMockAuthState
    >['signOut'],
  },
}))

vi.mock('@clerk/react', async () => {
  const { createClerkMock, createMockAuthState: initAuthState } = await import(
    '@/test/clerkMock'
  )
  Object.assign(mockAuthState, initAuthState(true))
  return createClerkMock(mockAuthState)
})

function renderWorkspace(eventId = 'evt-1') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/events/${eventId}`]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const baseEvent: EventResponse = {
  id: 'evt-1',
  name: 'Autumn Harvest 2026',
  date: '2026-10-12',
  location: 'Botanic Garden',
  description: 'Outdoor portraits.',
  cover_photo_id: null,
  cover_url: null,
  invitation_token: 'tok-harvest',
  status: 'CREATED',
  is_organizer: true,
}

describe('Upload Queue, Filters, Scan & Polling (#49)', () => {
  beforeEach(() => {
    resetMockAuthState(mockAuthState, true)
    useUploadQueueStore.getState().resetQueue()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('validates unsupported MIME types before starting uploads', async () => {
    const user = userEvent.setup({ applyAccept: false })
    let presignCalled = false

    mswServer.use(
      http.get('/api/v1/events/evt-1', () => HttpResponse.json(baseEvent)),
      http.get('/api/v1/events/evt-1/photos', () => HttpResponse.json([])),
      http.post('/api/v1/events/evt-1/photos/presign', () => {
        presignCalled = true
        return HttpResponse.json({}, { status: 201 })
      }),
    )

    renderWorkspace()

    const fileInput = await screen.findByLabelText(/choose photos to upload/i)
    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' })
    await user.upload(fileInput, badFile)

    expect(
      await screen.findByText(/unsupported format\. use jpeg, png, webp, or heic/i),
    ).toBeInTheDocument()
    expect(presignCalled).toBe(false)
  })

  it('rejects empty or oversized files before starting uploads', async () => {
    const user = userEvent.setup({ applyAccept: false })
    let presignCalled = false

    mswServer.use(
      http.get('/api/v1/events/evt-1', () => HttpResponse.json(baseEvent)),
      http.get('/api/v1/events/evt-1/photos', () => HttpResponse.json([])),
      http.post('/api/v1/events/evt-1/photos/presign', () => {
        presignCalled = true
        return HttpResponse.json({}, { status: 201 })
      }),
    )

    renderWorkspace()

    const fileInput = await screen.findByLabelText(/choose photos to upload/i)
    const emptyFile = new File([], 'empty.jpg', { type: 'image/jpeg' })
    const oversizedFile = new File(['x'], 'huge.jpg', { type: 'image/jpeg' })
    Object.defineProperty(oversizedFile, 'size', {
      value: 50 * 1024 * 1024 + 1,
    })

    await user.upload(fileInput, [emptyFile, oversizedFile])

    const errors = await screen.findAllByText(
      /file must be between 1 b and 50 mb/i,
    )
    expect(errors).toHaveLength(2)
    expect(presignCalled).toBe(false)
  })

  it('supports drag-and-drop uploads including .heic files with empty browser MIME type', async () => {
    let presignedContentType: string | null = null

    mswServer.use(
      http.get('/api/v1/events/evt-1', () => HttpResponse.json(baseEvent)),
      http.get('/api/v1/events/evt-1/photos', () => HttpResponse.json([])),
      http.post('/api/v1/events/evt-1/photos/presign', async ({ request }) => {
        const body = (await request.json()) as { content_type: string }
        presignedContentType = body.content_type
        return HttpResponse.json(
          {
            photo_id: 'photo-heic',
            upload_url: 'https://s3.example.com/upload/photo-heic',
            expires_in: 300,
          },
          { status: 201 },
        )
      }),
      http.put('https://s3.example.com/upload/photo-heic', () =>
        new HttpResponse(null, { status: 200 }),
      ),
      http.post('/api/v1/events/evt-1/photos/photo-heic/confirm', () =>
        HttpResponse.json({
          id: 'photo-heic',
          event_id: 'evt-1',
          filename: 'portrait.heic',
          mime_type: 'image/heic',
          file_size: 4,
          processing_status: 'PENDING',
          url: 'https://cdn.example.com/portrait.heic',
        }),
      ),
    )

    renderWorkspace()

    const dropzone = (await screen.findByText(/drag and drop photos here/i))
      .closest('div')!
    const heicFile = new File(['heic'], 'portrait.heic', { type: '' })

    fireEvent.drop(dropzone, {
      dataTransfer: { files: [heicFile] },
    })

    expect(await screen.findByText('portrait.heic')).toBeInTheDocument()
    expect(await screen.findByText('Uploaded')).toBeInTheDocument()
    expect(presignedContentType).toBe('image/heic')
  })

  it('runs 2-step presign -> S3 PUT (no Auth header) -> confirm and updates Upload Queue Drawer', async () => {
    const user = userEvent.setup()
    let currentPhotos: PhotoResponse[] = []
    let putAuthHeader: string | null = 'unexpected'
    const sequence: string[] = []

    mswServer.use(
      http.get('/api/v1/events/evt-1', () => HttpResponse.json(baseEvent)),
      http.get('/api/v1/events/evt-1/photos', () =>
        HttpResponse.json(currentPhotos),
      ),
      http.post('/api/v1/events/evt-1/photos/presign', () => {
        sequence.push('presign')
        return HttpResponse.json(
          {
            photo_id: 'photo-new',
            upload_url: 'https://s3.example.com/upload/photo-new',
            expires_in: 300,
          },
          { status: 201 },
        )
      }),
      http.put('https://s3.example.com/upload/photo-new', ({ request }) => {
        sequence.push('put')
        putAuthHeader = request.headers.get('Authorization')
        return new HttpResponse(null, { status: 200 })
      }),
      http.post('/api/v1/events/evt-1/photos/photo-new/confirm', () => {
        sequence.push('confirm')
        const confirmed: PhotoResponse = {
          id: 'photo-new',
          event_id: 'evt-1',
          filename: 'portrait.jpg',
          mime_type: 'image/jpeg',
          file_size: 1024,
          processing_status: 'PENDING',
          url: 'https://cdn.example.com/portrait.jpg',
        }
        currentPhotos = [confirmed]
        return HttpResponse.json(confirmed)
      }),
    )

    renderWorkspace()

    const fileInput = await screen.findByLabelText(/choose photos to upload/i)
    const validFile = new File(['img-bytes'], 'portrait.jpg', {
      type: 'image/jpeg',
    })
    await user.upload(fileInput, validFile)

    expect(
      await screen.findByText(/1 of 1 uploaded \(100%\)/i),
    ).toBeInTheDocument()
    expect(sequence).toEqual(['presign', 'put', 'confirm'])
    expect(putAuthHeader).toBeNull()
    expect(await screen.findByText('portrait.jpg', { selector: 'span' })).toBeInTheDocument()
  })

  it('retries only confirm when confirm fails after S3 PUT succeeds', async () => {
    const user = userEvent.setup()
    let presignCount = 0
    let putCount = 0
    let confirmCount = 0
    let currentPhotos: PhotoResponse[] = []

    mswServer.use(
      http.get('/api/v1/events/evt-1', () => HttpResponse.json(baseEvent)),
      http.get('/api/v1/events/evt-1/photos', () =>
        HttpResponse.json(currentPhotos),
      ),
      http.post('/api/v1/events/evt-1/photos/presign', () => {
        presignCount += 1
        return HttpResponse.json(
          {
            photo_id: 'photo-retry',
            upload_url: 'https://s3.example.com/upload/photo-retry',
            expires_in: 300,
          },
          { status: 201 },
        )
      }),
      http.put('https://s3.example.com/upload/photo-retry', () => {
        putCount += 1
        return new HttpResponse(null, { status: 200 })
      }),
      http.post('/api/v1/events/evt-1/photos/photo-retry/confirm', () => {
        confirmCount += 1
        if (confirmCount === 1) {
          return HttpResponse.json(
            { detail: 'Object verification timed out' },
            { status: 500 },
          )
        }
        const confirmed: PhotoResponse = {
          id: 'photo-retry',
          event_id: 'evt-1',
          filename: 'retry.png',
          mime_type: 'image/png',
          file_size: 512,
          processing_status: 'PENDING',
          url: 'https://cdn.example.com/retry.png',
        }
        currentPhotos = [confirmed]
        return HttpResponse.json(confirmed)
      }),
    )

    renderWorkspace()

    const fileInput = await screen.findByLabelText(/choose photos to upload/i)
    await user.upload(
      fileInput,
      new File(['png'], 'retry.png', { type: 'image/png' }),
    )

    expect(
      await screen.findByText(/object verification timed out/i),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^retry$/i }))

    expect(
      await screen.findByText(/1 of 1 uploaded \(100%\)/i),
    ).toBeInTheDocument()
    expect(presignCount).toBe(1)
    expect(putCount).toBe(1)
    expect(confirmCount).toBe(2)
  })

  it('filters Photo Grid across all 5 PhotoStatus pills and triggers Scan + Retry Failed', async () => {
    const user = userEvent.setup()
    const scanRequests: string[] = []
    const mixedPhotos: PhotoResponse[] = [
      {
        id: 'p-pending',
        event_id: 'evt-1',
        filename: 'pending.jpg',
        mime_type: 'image/jpeg',
        file_size: 100,
        processing_status: 'PENDING',
        url: 'https://cdn.example.com/p-pending.jpg',
      },
      {
        id: 'p-failed',
        event_id: 'evt-1',
        filename: 'failed.jpg',
        mime_type: 'image/jpeg',
        file_size: 100,
        processing_status: 'FAILED',
        url: 'https://cdn.example.com/p-failed.jpg',
      },
      {
        id: 'p-done',
        event_id: 'evt-1',
        filename: 'done.jpg',
        mime_type: 'image/jpeg',
        file_size: 100,
        processing_status: 'COMPLETED',
        url: 'https://cdn.example.com/p-done.jpg',
      },
    ]

    mswServer.use(
      http.get('/api/v1/events/evt-1', () => HttpResponse.json(baseEvent)),
      http.get('/api/v1/events/evt-1/photos', () =>
        HttpResponse.json(mixedPhotos),
      ),
      http.post('/api/v1/events/evt-1/scan', ({ request }) => {
        const url = new URL(request.url)
        scanRequests.push(url.searchParams.get('retry_failed') ?? 'false')
        return HttpResponse.json(
          {
            event_id: 'evt-1',
            queued_count: 1,
            event_status: 'PROCESSING',
          },
          { status: 202 },
        )
      }),
    )

    renderWorkspace()

    expect(await screen.findByText('pending.jpg')).toBeInTheDocument()

    for (const status of [
      'UPLOADING',
      'PENDING',
      'PROCESSING',
      'COMPLETED',
      'FAILED',
    ]) {
      expect(
        screen.getByRole('button', { name: new RegExp(`^${status}\\b`, 'i') }),
      ).toBeInTheDocument()
    }

    await user.click(screen.getByRole('button', { name: /^FAILED\b/i }))
    expect(screen.getByText('failed.jpg')).toBeInTheDocument()
    expect(screen.queryByText('pending.jpg')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /start scanning/i }))
    expect(
      await screen.findByText(/queued 1 photo for face scanning/i),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /retry failed \(1\)/i }))
    await waitFor(() => {
      expect(scanRequests).toEqual(['false', 'true'])
    })
  })

  it('polls Event and Photos while PROCESSING and stops once settled', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let eventFetches = 0
    let photoFetches = 0

    mswServer.use(
      http.get('/api/v1/events/evt-1', () => {
        eventFetches += 1
        return HttpResponse.json({
          ...baseEvent,
          status: eventFetches >= 2 ? 'READY' : 'PROCESSING',
        })
      }),
      http.get('/api/v1/events/evt-1/photos', () => {
        photoFetches += 1
        return HttpResponse.json([
          {
            id: 'p-1',
            event_id: 'evt-1',
            filename: 'scan.jpg',
            mime_type: 'image/jpeg',
            file_size: 100,
            processing_status: photoFetches >= 2 ? 'COMPLETED' : 'PROCESSING',
            url: 'https://cdn.example.com/scan.jpg',
          },
        ])
      }),
    )

    renderWorkspace()

    expect((await screen.findAllByText('PROCESSING')).length).toBeGreaterThan(0)
    expect(eventFetches).toBe(1)
    expect(photoFetches).toBe(1)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4100)
    })

    expect(await screen.findByText('READY')).toBeInTheDocument()
    const settledEventFetches = eventFetches
    const settledPhotoFetches = photoFetches
    expect(settledEventFetches).toBeGreaterThanOrEqual(2)
    expect(settledPhotoFetches).toBeGreaterThanOrEqual(2)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(8500)
    })

    expect(eventFetches).toBe(settledEventFetches)
    expect(photoFetches).toBe(settledPhotoFetches)
  })

  it('polls both Event and Photos when Event is READY but a Photo is PROCESSING', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let eventFetches = 0
    let photoFetches = 0

    mswServer.use(
      http.get('/api/v1/events/evt-1', () => {
        eventFetches += 1
        return HttpResponse.json({
          ...baseEvent,
          status: 'READY',
        })
      }),
      http.get('/api/v1/events/evt-1/photos', () => {
        photoFetches += 1
        return HttpResponse.json([
          {
            id: 'p-1',
            event_id: 'evt-1',
            filename: 'rescan.jpg',
            mime_type: 'image/jpeg',
            file_size: 100,
            processing_status: photoFetches >= 2 ? 'COMPLETED' : 'PROCESSING',
            url: 'https://cdn.example.com/rescan.jpg',
          },
        ])
      }),
    )

    renderWorkspace()

    expect(await screen.findByText('rescan.jpg')).toBeInTheDocument()
    expect(eventFetches).toBe(1)
    expect(photoFetches).toBe(1)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4100)
    })

    await waitFor(() => {
      expect(photoFetches).toBeGreaterThanOrEqual(2)
      expect(eventFetches).toBeGreaterThanOrEqual(2)
    })

    const settledEventFetches = eventFetches
    const settledPhotoFetches = photoFetches

    await act(async () => {
      await vi.advanceTimersByTimeAsync(8500)
    })

    expect(eventFetches).toBe(settledEventFetches)
    expect(photoFetches).toBe(settledPhotoFetches)
  })
})
