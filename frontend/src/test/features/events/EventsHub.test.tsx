import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '@/app/routes/AppRoutes'
import type { EventCreateRequest, EventResponse } from '@/features/events/types'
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

const sampleEvents: EventResponse[] = [
  {
    id: 'evt-1',
    name: 'Convocation 2026',
    date: '2026-05-18',
    location: 'Stanford Memorial Auditorium',
    description: 'Annual university commencement ceremony capturing graduate portraits',
    cover_photo_id: 'photo-1',
    cover_url: 'https://cdn.framefind.test/convocation.jpg',
    invitation_token: 'tok-1',
    status: 'READY',
    is_organizer: true,
  },
  {
    id: 'evt-2',
    name: 'Design Systems Offsite',
    date: '2026-07-14',
    location: 'Sea Ranch Lodge, CA',
    description: 'Three-day coastal workshop for product designers and engineers.',
    cover_photo_id: 'photo-2',
    cover_url: 'https://cdn.framefind.test/offsite.jpg',
    invitation_token: 'tok-2',
    status: 'PROCESSING',
    is_organizer: false,
  },
  {
    id: 'evt-3',
    name: 'Autumn Wedding Showcase',
    date: '2026-09-26',
    location: 'Beaulieu Garden, Napa',
    description: 'Curated bridal and floral exhibition.',
    cover_photo_id: null,
    cover_url: null,
    invitation_token: 'tok-3',
    status: 'CREATED',
    is_organizer: true,
  },
]

function renderEventsHub() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/events']}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Events Hub (#46)', () => {
  beforeEach(() => {
    resetMockAuthState(mockAuthState, true)
  })

  it('renders Event cards with cover images, warm fallback, role labels, and status pills', async () => {
    mswServer.use(
      http.get('/api/v1/events', () => HttpResponse.json(sampleEvents)),
    )

    renderEventsHub()

    expect(await screen.findByText('Convocation 2026')).toBeInTheDocument()
    expect(screen.getByText('Design Systems Offsite')).toBeInTheDocument()
    expect(screen.getByText('Autumn Wedding Showcase')).toBeInTheDocument()

    // Cover image vs fallback
    expect(screen.getByAltText('Convocation 2026 cover')).toHaveAttribute(
      'src',
      'https://cdn.framefind.test/convocation.jpg',
    )
    expect(screen.getByText(/no cover photo yet/i)).toBeInTheDocument()

    // Status pills & role labels
    expect(screen.getByText('READY')).toBeInTheDocument()
    expect(screen.getByText('PROCESSING')).toBeInTheDocument()
    expect(screen.getByText('CREATED')).toBeInTheDocument()
    expect(screen.getAllByText(/organizer/i).length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText(/participant/i)).toBeInTheDocument()
  })

  it('filters Events by Organized / Joined tabs and search query', async () => {
    mswServer.use(
      http.get('/api/v1/events', () => HttpResponse.json(sampleEvents)),
    )

    const user = userEvent.setup()
    renderEventsHub()

    await screen.findByText('Convocation 2026')

    const sidebarNav = screen.getByRole('navigation', { name: /event filters/i })

    await user.click(within(sidebarNav).getByRole('button', { name: /joined/i }))
    expect(screen.getByText('Design Systems Offsite')).toBeInTheDocument()
    expect(screen.queryByText('Convocation 2026')).not.toBeInTheDocument()

    await user.click(within(sidebarNav).getByRole('button', { name: /organized/i }))
    expect(screen.getByText('Convocation 2026')).toBeInTheDocument()
    expect(screen.getByText('Autumn Wedding Showcase')).toBeInTheDocument()
    expect(screen.queryByText('Design Systems Offsite')).not.toBeInTheDocument()

    await user.click(within(sidebarNav).getByRole('button', { name: /all events/i }))

    // Also verify inline tab filter pills
    await user.click(screen.getByRole('button', { name: 'Joined (1)' }))
    expect(screen.getByText('Design Systems Offsite')).toBeInTheDocument()
    expect(screen.queryByText('Convocation 2026')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'All (3)' }))
    const searchInput = screen.getByPlaceholderText(/search events/i)
    await user.type(searchInput, 'Convocation')
    expect(screen.getByText('Convocation 2026')).toBeInTheDocument()
    expect(screen.queryByText('Autumn Wedding Showcase')).not.toBeInTheDocument()
  })

  it('shows empty state with Create Event CTA when user has 0 Events', async () => {
    mswServer.use(
      http.get('/api/v1/events', () => HttpResponse.json([])),
    )

    renderEventsHub()

    expect(await screen.findByText(/no events yet/i)).toBeInTheDocument()
    expect(
      screen.getAllByRole('button', { name: /create event/i }).length,
    ).toBeGreaterThanOrEqual(1)
  })

  it('validates Create Event Modal, submits POST /api/v1/events, and refreshes the list', async () => {
    const events: EventResponse[] = []
    let capturedBody: EventCreateRequest | null = null

    mswServer.use(
      http.get('/api/v1/events', () => HttpResponse.json(events)),
      http.post('/api/v1/events', async ({ request }) => {
        capturedBody = (await request.json()) as EventCreateRequest
        const created: EventResponse = {
          id: 'evt-new',
          name: capturedBody.name,
          date: capturedBody.date,
          location: capturedBody.location ?? null,
          description: capturedBody.description ?? null,
          cover_photo_id: null,
          cover_url: null,
          invitation_token: 'tok-new',
          status: 'CREATED',
          is_organizer: true,
        }
        events.push(created)
        return HttpResponse.json(created, { status: 201 })
      }),
    )

    const user = userEvent.setup()
    renderEventsHub()

    await screen.findByText(/no events yet/i)

    // Open Create Event modal
    await user.click(screen.getAllByRole('button', { name: /create event/i })[0])
    const dialog = await screen.findByRole('dialog')

    // Submit empty form -> name validation
    await user.click(within(dialog).getByRole('button', { name: /create event/i }))
    expect(
      await within(dialog).findByText(/event name is required/i),
    ).toBeInTheDocument()

    // Fill name without date -> date validation
    await user.type(within(dialog).getByLabelText(/event name/i), 'Summer Gala 2026')
    await user.click(within(dialog).getByRole('button', { name: /create event/i }))
    expect(
      await within(dialog).findByText(/event date is required/i),
    ).toBeInTheDocument()

    // Fill remaining fields and submit
    await user.type(within(dialog).getByLabelText(/event date/i), '2026-06-21')
    await user.type(within(dialog).getByLabelText(/location/i), 'Conservatory of Flowers')
    await user.type(within(dialog).getByLabelText(/description/i), 'Evening reception')

    await user.click(within(dialog).getByRole('button', { name: /create event/i }))

    const newCardTitle = await screen.findByText('Summer Gala 2026')
    expect(newCardTitle.closest('a')).toHaveAttribute('data-highlighted', 'true')
    expect(capturedBody).toEqual({
      name: 'Summer Gala 2026',
      date: '2026-06-21',
      location: 'Conservatory of Flowers',
      description: 'Evening reception',
    })
  })

  it('opens ShareInvitationModal from Organizer Event card share button', async () => {
    mswServer.use(
      http.get('/api/v1/events', () => HttpResponse.json(sampleEvents)),
      http.get('/api/v1/events/evt-1/invitation', () =>
        HttpResponse.json({
          invitation_token: 'tok-1',
          invitation_url: 'https://framefind.app/join/tok-1',
        }),
      ),
    )

    const user = userEvent.setup()
    renderEventsHub()

    await screen.findByText('Convocation 2026')
    await user.click(
      screen.getByRole('button', { name: /share convocation 2026 invitation/i }),
    )

    expect(
      await screen.findByDisplayValue('https://framefind.app/join/tok-1'),
    ).toBeInTheDocument()
    expect(screen.getByTestId('invitation-qr-code')).toBeInTheDocument()
  })
})
