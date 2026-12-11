import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '@/app/routes/AppRoutes'
import type { EventResponse } from '@/features/events/types'
import { useSearchStore } from '@/features/photos/searchStore'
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

function renderAt(initialPath: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const readyEvent: EventResponse = {
  id: 'evt-1',
  name: 'Autumn Harvest 2026',
  date: '2026-10-12',
  location: 'Botanic Garden',
  description: 'Outdoor portraits.',
  cover_photo_id: null,
  cover_url: null,
  status: 'READY',
  is_organizer: false,
  invitation_token: 'inv-token-1',
}

describe('Ephemeral Selfie Search & Matched Moments (#50)', () => {
  beforeEach(() => {
    resetMockAuthState(mockAuthState, true)
    useSearchStore.getState().resetAll()
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-selfie-preview')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    // jsdom's FormData is incompatible with Node undici's fetch/MSW body reader.
    const originalFetch = globalThis.fetch
    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      if (init?.body instanceof FormData) {
        const file = init.body.get('file')
        const headers = new Headers(init.headers)
        headers.set('x-test-has-selfie-file', file instanceof File ? '1' : '0')
        return originalFetch(input, {
          ...init,
          headers,
          body: file instanceof File ? file : undefined,
        })
      }
      return originalFetch(input, init)
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('navigates from workspace to Selfie Search, shows privacy notice, and locks when Event is not READY', async () => {
    const processingEvent: EventResponse = {
      ...readyEvent,
      status: 'PROCESSING',
    }

    mswServer.use(
      http.get('/api/v1/events/:eventId', () => {
        return HttpResponse.json(processingEvent)
      }),
      http.get('/api/v1/events/:eventId/photos', () => {
        return HttpResponse.json([])
      }),
    )

    const user = userEvent.setup()
    renderAt('/events/evt-1')

    const searchCta = await screen.findByRole('link', {
      name: /search with selfie/i,
    })
    await user.click(searchCta)

    expect(
      await screen.findByRole('heading', { level: 1, name: /selfie search/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/processed strictly in memory/i),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 2, name: /selfie search is locked/i }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /find my photos/i }),
    ).not.toBeInTheDocument()
  })

  it('uploads a portrait Selfie, shows synchronous scanning modal, and handles 400 and 409 errors', async () => {
    let resolveSearch: ((value: Response) => void) | undefined
    let attempt = 0

    mswServer.use(
      http.get('/api/v1/events/:eventId', () => {
        return HttpResponse.json(readyEvent)
      }),
      http.post('/api/v1/events/:eventId/search', async ({ request }) => {
        expect(request.headers.get('x-test-has-selfie-file')).toBe('1')
        attempt += 1

        if (attempt === 1) {
          return new Promise<Response>((resolve) => {
            resolveSearch = resolve
          })
        }

        if (attempt === 2) {
          return HttpResponse.json(
            { detail: 'No face detected in selfie.' },
            { status: 400 },
          )
        }

        return HttpResponse.json(
          { detail: 'Event is not ready for search' },
          { status: 409 },
        )
      }),
    )

    const user = userEvent.setup()
    renderAt('/events/evt-1/search')

    await screen.findByRole('heading', { level: 1, name: /selfie search/i })

    const fileInput = screen.getByLabelText(/upload portrait/i)
    const selfieFile = new File(['selfie-bytes'], 'me.jpg', {
      type: 'image/jpeg',
    })
    await user.upload(fileInput, selfieFile)
    expect(
      await screen.findByAltText(/selected selfie preview/i),
    ).toBeInTheDocument()

    const submitButton = screen.getByRole('button', { name: /find my photos/i })
    expect(submitButton).toBeEnabled()
    await user.click(submitButton)

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await waitFor(() => {
      expect(attempt).toBe(1)
    })
    const scanningDialog = await screen.findByRole('dialog')
    expect(scanningDialog).toHaveTextContent(/scanning event photos/i)
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()

    resolveSearch?.(
      HttpResponse.json(
        { detail: 'Multiple faces detected in selfie. Please upload a solo portrait.' },
        { status: 400 },
      ),
    )

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
    expect(screen.getByRole('alert')).toHaveTextContent(
      /multiple faces detected in selfie/i,
    )

    await user.click(screen.getByRole('button', { name: /find my photos/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /no face detected in selfie/i,
    )

    await user.click(screen.getByRole('button', { name: /find my photos/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /event is not ready for search/i,
    )
  })

  it('captures a Selfie via live camera and renders Matched Moments with Lightbox download', async () => {
    const stopTrack = vi.fn()
    const mockStream = {
      getTracks: () => [{ stop: stopTrack }],
    } as unknown as MediaStream

    const getUserMedia = vi.fn().mockResolvedValue(mockStream)
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia },
    })

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D)
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
      (callback) => {
        callback(new Blob(['captured-selfie'], { type: 'image/jpeg' }))
      },
    )

    mswServer.use(
      http.get('/api/v1/events/:eventId', () => {
        return HttpResponse.json(readyEvent)
      }),
      http.post('/api/v1/events/:eventId/search', ({ request }) => {
        expect(request.headers.get('x-test-has-selfie-file')).toBe('1')
        return HttpResponse.json({
          event_id: 'evt-1',
          match_count: 2,
          matches: [
            {
              photo_id: 'photo-1',
              filename: 'IMG_001.jpg',
              similarity: 0.92,
              url: 'https://cdn.example.com/photo-1.jpg',
            },
            {
              photo_id: 'photo-2',
              filename: 'IMG_002.jpg',
              similarity: 0.78,
              url: 'https://cdn.example.com/photo-2.jpg',
            },
          ],
        })
      }),
      http.get('/api/v1/photos/:photoId', ({ params }) => {
        return HttpResponse.json({
          photo_id: params.photoId,
          filename: 'IMG_001.jpg',
          mime_type: 'image/jpeg',
          url: 'https://cdn.example.com/photo-1-full.jpg',
          expires_in: 300,
        })
      }),
    )

    const user = userEvent.setup()
    renderAt('/events/evt-1/search')

    await screen.findByRole('heading', { level: 1, name: /selfie search/i })
    await user.click(screen.getByRole('button', { name: /use camera/i }))

    const captureBtn = await screen.findByRole('button', {
      name: /capture selfie/i,
    })
    await user.click(captureBtn)

    expect(
      await screen.findByAltText(/selected selfie preview/i),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /find my photos/i }))

    expect(
      await screen.findByRole('heading', { level: 1, name: /matched moments/i }),
    ).toBeInTheDocument()
    expect(screen.getByText(/2 matches found/i)).toBeInTheDocument()
    expect(screen.getByText(/92% match/i)).toBeInTheDocument()
    expect(screen.getByText(/78% match/i)).toBeInTheDocument()
    expect(useSearchStore.getState().resultsByEventId['evt-1']?.match_count).toBe(2)

    await user.click(screen.getByRole('button', { name: /view img_001\.jpg/i }))
    const downloadLink = await screen.findByRole('link', {
      name: /download original/i,
    })
    expect(downloadLink).toHaveAttribute(
      'href',
      'https://cdn.example.com/photo-1-full.jpg',
    )
    expect(downloadLink).toHaveAttribute('download', 'IMG_001.jpg')
    expect(stopTrack).toHaveBeenCalled()
  })

  it('handles 0-match empty state in Matched Moments', async () => {
    mswServer.use(
      http.get('/api/v1/events/:eventId', () => {
        return HttpResponse.json(readyEvent)
      }),
      http.post('/api/v1/events/:eventId/search', ({ request }) => {
        expect(request.headers.get('x-test-has-selfie-file')).toBe('1')
        return HttpResponse.json({
          event_id: 'evt-1',
          match_count: 0,
          matches: [],
        })
      }),
    )

    const user = userEvent.setup()
    renderAt('/events/evt-1/search')

    await screen.findByRole('heading', { level: 1, name: /selfie search/i })
    const fileInput = screen.getByLabelText(/upload portrait/i)
    await user.upload(
      fileInput,
      new File(['selfie-bytes'], 'me.jpg', { type: 'image/jpeg' }),
    )
    await user.click(screen.getByRole('button', { name: /find my photos/i }))

    expect(
      await screen.findByRole('heading', { level: 1, name: /matched moments/i }),
    ).toBeInTheDocument()
    expect(screen.getByText(/no matching photos found/i)).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /try another selfie/i }),
    ).toHaveAttribute('href', '/events/evt-1/search')
  })
})
