import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '@/app/routes/AppRoutes'
import type { EventResponse } from '@/features/events/types'
import type { PhotoResponse, PhotoUrlResponse } from '@/features/photos/types'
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
  name: 'Summer Solstice Gala 2026',
  date: '2026-06-21',
  location: 'Conservatory of Flowers',
  description: 'Evening celebration under glass.',
  cover_photo_id: 'photo-1',
  cover_url: 'https://cdn.example.com/cover-1.jpg',
  invitation_token: 'tok-abc',
  status: 'READY',
  is_organizer: true,
}

const samplePhotos: PhotoResponse[] = [
  {
    id: 'photo-1',
    event_id: 'evt-1',
    filename: 'IMG_4821.jpg',
    mime_type: 'image/jpeg',
    file_size: 4_200_000,
    processing_status: 'COMPLETED',
    url: 'https://cdn.example.com/photo-1.jpg',
  },
  {
    id: 'photo-2',
    event_id: 'evt-1',
    filename: 'IMG_4824.jpg',
    mime_type: 'image/jpeg',
    file_size: 3_100_000,
    processing_status: 'COMPLETED',
    url: 'https://cdn.example.com/photo-2.jpg',
  },
]

function makePhotoUrlResponse(photo: PhotoResponse): PhotoUrlResponse {
  return {
    photo_id: photo.id,
    filename: photo.filename,
    mime_type: photo.mime_type,
    url: `https://cdn.example.com/original-${photo.id}.jpg`,
    expires_in: 300,
  }
}

function createCoverPatchHandler(
  getEvent: () => EventResponse,
  setEvent: (next: EventResponse) => void,
  onPatch?: (photoId: string) => void,
) {
  return http.patch('/api/v1/events/evt-1/cover', async ({ request }) => {
    const body = (await request.json()) as { photo_id: string }
    onPatch?.(body.photo_id)
    const nextEvent: EventResponse = {
      ...getEvent(),
      cover_photo_id: body.photo_id,
      cover_url: 'https://cdn.example.com/cover-2.jpg',
    }
    setEvent(nextEvent)
    return HttpResponse.json(nextEvent)
  })
}

describe('EventWorkspace (#48)', () => {
  beforeEach(() => {
    resetMockAuthState(mockAuthState, true)
  })

  it('renders Organizer workspace header, controls, and Photo grid', async () => {
    mswServer.use(
      http.get('/api/v1/events/evt-1', () => HttpResponse.json(baseEvent)),
      http.get('/api/v1/events/evt-1/photos', () =>
        HttpResponse.json(samplePhotos),
      ),
    )

    renderWorkspace()

    expect(
      await screen.findByRole('heading', { name: 'Summer Solstice Gala 2026' }),
    ).toBeInTheDocument()
    expect(screen.getByText('ORGANIZER')).toBeInTheDocument()
    expect(screen.getByText('READY')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /share/i })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /set cover/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /delete event/i }),
    ).toBeInTheDocument()
    expect(screen.getByText('IMG_4821.jpg')).toBeInTheDocument()
    expect(screen.getByText('IMG_4824.jpg')).toBeInTheDocument()
  })

  it('hides Organizer controls in Participant view and disables Selfie search when Event is not READY', async () => {
    mswServer.use(
      http.get('/api/v1/events/evt-1', () =>
        HttpResponse.json({
          ...baseEvent,
          is_organizer: false,
          status: 'PROCESSING',
        }),
      ),
      http.get('/api/v1/events/evt-1/photos', () =>
        HttpResponse.json(samplePhotos),
      ),
    )

    renderWorkspace()

    expect(
      await screen.findByRole('heading', { name: 'Summer Solstice Gala 2026' }),
    ).toBeInTheDocument()
    expect(screen.getByText('PARTICIPANT')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /share/i })).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /set cover/i }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /delete event/i }),
    ).not.toBeInTheDocument()

    const searchBtn = screen.getByRole('button', {
      name: /search with selfie/i,
    })
    expect(searchBtn).toBeDisabled()
    expect(
      screen.getByText(/selfie search is coming soon/i),
    ).toBeInTheDocument()
  })

  it('shows empty state when Event has 0 Photos', async () => {
    mswServer.use(
      http.get('/api/v1/events/evt-1', () => HttpResponse.json(baseEvent)),
      http.get('/api/v1/events/evt-1/photos', () => HttpResponse.json([])),
    )

    renderWorkspace()

    expect(
      await screen.findByRole('heading', { name: /no photos yet/i }),
    ).toBeInTheDocument()
  })

  it('opens Photo Lightbox, fetches full-res URL, and hides Organizer actions for Participants', async () => {
    const user = userEvent.setup()
    const photoDetail = makePhotoUrlResponse(samplePhotos[0])

    mswServer.use(
      http.get('/api/v1/events/evt-1', () =>
        HttpResponse.json({ ...baseEvent, is_organizer: false }),
      ),
      http.get('/api/v1/events/evt-1/photos', () =>
        HttpResponse.json(samplePhotos),
      ),
      http.get('/api/v1/photos/photo-1', () => HttpResponse.json(photoDetail)),
    )

    renderWorkspace()

    await user.click(
      await screen.findByRole('button', { name: 'Open IMG_4821.jpg' }),
    )

    expect(
      await screen.findByRole('heading', { name: 'Photo Details' }),
    ).toBeInTheDocument()
    const downloadLink = await screen.findByRole('link', {
      name: /download original/i,
    })
    expect(downloadLink).toHaveAttribute(
      'href',
      'https://cdn.example.com/original-photo-1.jpg',
    )
    expect(
      screen.queryByRole('button', { name: /set as event cover/i }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /delete photo/i }),
    ).not.toBeInTheDocument()
  })

  it('updates Event Cover via SetCoverModal and disables UPLOADING Photos', async () => {
    const user = userEvent.setup()
    let currentEvent = { ...baseEvent }
    const photosWithUploading: PhotoResponse[] = [
      ...samplePhotos,
      {
        id: 'photo-uploading',
        event_id: 'evt-1',
        filename: 'IMG_UPLOADING.jpg',
        mime_type: 'image/jpeg',
        file_size: 1_000_000,
        processing_status: 'UPLOADING',
        url: 'https://cdn.example.com/uploading.jpg',
      },
    ]

    let patchedPhotoId: string | null = null
    mswServer.use(
      http.get('/api/v1/events/evt-1', () => HttpResponse.json(currentEvent)),
      http.get('/api/v1/events/evt-1/photos', () =>
        HttpResponse.json(photosWithUploading),
      ),
      createCoverPatchHandler(
        () => currentEvent,
        (next) => {
          currentEvent = next
        },
        (photoId) => {
          patchedPhotoId = photoId
        },
      ),
    )

    renderWorkspace()

    await user.click(await screen.findByRole('button', { name: /set cover/i }))

    expect(
      await screen.findByRole('heading', { name: /set event cover/i }),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('button', { name: 'Select IMG_UPLOADING.jpg as cover' }),
    ).toBeDisabled()

    await user.click(
      screen.getByRole('button', { name: 'Select IMG_4824.jpg as cover' }),
    )
    await user.click(screen.getByRole('button', { name: /save cover/i }))

    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: /set event cover/i }),
      ).not.toBeInTheDocument()
    })
    expect(patchedPhotoId).toBe('photo-2')
    await waitFor(() => {
      expect(
        screen.getByAltText('Summer Solstice Gala 2026 cover'),
      ).toHaveAttribute('src', 'https://cdn.example.com/cover-2.jpg')
    })
  })

  it('confirms Photo deletion with last-COMPLETED warning and reverts Event status', async () => {
    const user = userEvent.setup()
    let currentEvent = { ...baseEvent }
    let currentPhotos: PhotoResponse[] = [samplePhotos[0]]

    mswServer.use(
      http.get('/api/v1/events/evt-1', () => HttpResponse.json(currentEvent)),
      http.get('/api/v1/events/evt-1/photos', () =>
        HttpResponse.json(currentPhotos),
      ),
      http.get('/api/v1/photos/photo-1', () =>
        HttpResponse.json(makePhotoUrlResponse(samplePhotos[0])),
      ),
      http.delete('/api/v1/photos/photo-1', () => {
        currentPhotos = []
        currentEvent = { ...currentEvent, status: 'CREATED', cover_photo_id: null, cover_url: null }
        return new HttpResponse(null, { status: 204 })
      }),
    )

    renderWorkspace()

    await user.click(
      await screen.findByRole('button', { name: 'Open IMG_4821.jpg' }),
    )
    await user.click(
      await screen.findByRole('button', { name: /delete photo/i }),
    )

    expect(
      await screen.findByText(/revert the event status back to created/i),
    ).toBeInTheDocument()

    const confirmButtons = screen.getAllByRole('button', {
      name: /^delete photo$/i,
    })
    await user.click(confirmButtons[confirmButtons.length - 1])

    expect(
      await screen.findByRole('heading', { name: /no photos yet/i }),
    ).toBeInTheDocument()
    expect(screen.getByText('CREATED')).toBeInTheDocument()
  })

  it('confirms Event deletion and navigates back to Events Hub', async () => {
    const user = userEvent.setup()

    mswServer.use(
      http.get('/api/v1/events/evt-1', () => HttpResponse.json(baseEvent)),
      http.get('/api/v1/events/evt-1/photos', () =>
        HttpResponse.json(samplePhotos),
      ),
      http.get('/api/v1/events', () => HttpResponse.json([])),
      http.delete('/api/v1/events/evt-1', () => {
        return new HttpResponse(null, { status: 204 })
      }),
    )

    renderWorkspace()

    await user.click(
      await screen.findByRole('button', { name: /delete event/i }),
    )

    expect(
      await screen.findByText(/permanently removes the event, all photos/i),
    ).toBeInTheDocument()

    const confirmButtons = screen.getAllByRole('button', {
      name: /^delete event$/i,
    })
    await user.click(confirmButtons[confirmButtons.length - 1])

    expect(
      await screen.findByRole('heading', { name: /all events/i }),
    ).toBeInTheDocument()
  })

  it('navigates Photos in Organizer Lightbox and updates Event Cover', async () => {
    const user = userEvent.setup()
    let currentEvent = { ...baseEvent }

    mswServer.use(
      http.get('/api/v1/events/evt-1', () => HttpResponse.json(currentEvent)),
      http.get('/api/v1/events/evt-1/photos', () =>
        HttpResponse.json(samplePhotos),
      ),
      http.get('/api/v1/photos/photo-1', () =>
        HttpResponse.json(makePhotoUrlResponse(samplePhotos[0])),
      ),
      http.get('/api/v1/photos/photo-2', () =>
        HttpResponse.json(makePhotoUrlResponse(samplePhotos[1])),
      ),
      createCoverPatchHandler(
        () => currentEvent,
        (next) => {
          currentEvent = next
        },
      ),
    )

    renderWorkspace()

    await user.click(
      await screen.findByRole('button', { name: 'Open IMG_4821.jpg' }),
    )
    await user.click(
      await screen.findByRole('button', { name: /next photo/i }),
    )

    expect(await screen.findByText('IMG_4824.jpg', { selector: 'p' })).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: /set as event cover/i }),
    )

    expect(
      await screen.findByRole('button', { name: /current event cover/i }),
    ).toBeDisabled()
  })

  it('shows error fallback when Event fails to load', async () => {
    mswServer.use(
      http.get('/api/v1/events/evt-missing', () =>
        HttpResponse.json({ detail: 'Event not found' }, { status: 404 }),
      ),
      http.get('/api/v1/events/evt-missing/photos', () =>
        HttpResponse.json([]),
      ),
    )

    renderWorkspace('evt-missing')

    expect(
      await screen.findByRole('heading', { name: /unable to load event/i }),
    ).toBeInTheDocument()
    expect(screen.getByText('Event not found')).toBeInTheDocument()
  })
})
