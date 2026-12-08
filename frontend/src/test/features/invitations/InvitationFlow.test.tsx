import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '@/app/routes/AppRoutes'
import { ShareInvitationModal } from '@/features/events/components/ShareInvitationModal'
import type { InvitationResponse } from '@/features/events/types'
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

const sampleInvitation: InvitationResponse = {
  event_id: 'evt-1',
  event_name: 'Convocation 2026',
  date: '2026-11-28',
  location: 'Main Auditorium',
  description: 'Official ceremony and reception photography.',
  already_joined: false,
}

function renderWithQueryClient(ui: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  )
}

function renderAt(initialEntry: string) {
  return renderWithQueryClient(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/*" element={<AppRoutes />} />
        <Route
          path="/events/:eventId"
          element={<h1>Event Workspace Page</h1>}
        />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Invitation Flow (#47)', () => {
  beforeEach(() => {
    resetMockAuthState(mockAuthState, true)
  })

  it('redirects unauthenticated visitors on /join/:token to Clerk sign-in with redirect_url', async () => {
    resetMockAuthState(mockAuthState, false)
    renderAt('/join/tok-123')

    const signIn = await screen.findByTestId('clerk-sign-in')
    expect(signIn).toHaveAttribute('data-redirect', '/join/tok-123')
  })

  it('previews Invitation metadata and joins Event via POST /api/v1/events/:id/join', async () => {
    let capturedBody: { invitation_token?: string } | null = null

    mswServer.use(
      http.get('/api/v1/invitations/tok-123', () =>
        HttpResponse.json(sampleInvitation),
      ),
      http.post('/api/v1/events/evt-1/join', async ({ request }) => {
        capturedBody = (await request.json()) as { invitation_token?: string }
        return HttpResponse.json({
          message: 'Joined event',
          event_id: 'evt-1',
        })
      }),
    )

    const user = userEvent.setup()
    renderAt('/join/tok-123')

    expect(
      await screen.findByRole('heading', { name: 'Convocation 2026' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Nov 28, 2026')).toBeInTheDocument()
    expect(screen.getByText('Main Auditorium')).toBeInTheDocument()
    expect(
      screen.getByText('Official ceremony and reception photography.'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /join event/i }))

    await waitFor(() => {
      expect(capturedBody).toEqual({ invitation_token: 'tok-123' })
    })
    expect(
      await screen.findByRole('heading', { name: 'Event Workspace Page' }),
    ).toBeInTheDocument()
  })

  it('shows Open Event CTA when already_joined is true', async () => {
    mswServer.use(
      http.get('/api/v1/invitations/tok-joined', () =>
        HttpResponse.json({ ...sampleInvitation, already_joined: true }),
      ),
    )

    renderAt('/join/tok-joined')

    expect(
      await screen.findByRole('heading', { name: 'Convocation 2026' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /open event/i }),
    ).toHaveAttribute('href', '/events/evt-1')
    expect(
      screen.queryByRole('button', { name: /join event/i }),
    ).not.toBeInTheDocument()
  })

  it('shows clear error state on 404 invalid or expired invitation token', async () => {
    mswServer.use(
      http.get('/api/v1/invitations/tok-bad', () =>
        HttpResponse.json(
          { detail: 'Invitation not found or expired' },
          { status: 404 },
        ),
      ),
    )

    renderAt('/join/tok-bad')

    expect(
      await screen.findByText(/invitation not found or expired/i),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /back to events hub/i }),
    ).toHaveAttribute('href', '/events')
  })

  it('shows clear error state on 403 forbidden invitation response', async () => {
    mswServer.use(
      http.get('/api/v1/invitations/tok-forbidden', () =>
        HttpResponse.json(
          { detail: 'Invitation access denied' },
          { status: 403 },
        ),
      ),
    )

    renderAt('/join/tok-forbidden')

    expect(
      await screen.findByText(/invitation access denied/i),
    ).toBeInTheDocument()
  })

  it('fetches invitation link, renders QR code, and copies link in ShareInvitationModal', async () => {
    mswServer.use(
      http.get('/api/v1/events/evt-1/invitation', () =>
        HttpResponse.json({
          invitation_token: 'tok-share',
          invitation_url: 'https://framefind.app/join/tok-share',
        }),
      ),
    )

    const user = userEvent.setup()
    const writeText = vi
      .spyOn(navigator.clipboard, 'writeText')
      .mockResolvedValue(undefined)
    renderWithQueryClient(
      <ShareInvitationModal
        eventId="evt-1"
        open={true}
        onOpenChange={vi.fn()}
      />,
    )

    const urlInput = await screen.findByDisplayValue(
      'https://framefind.app/join/tok-share',
    )
    expect(urlInput).toHaveAttribute('readonly')
    expect(screen.getByTestId('invitation-qr-code')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /copy link/i }))
    expect(writeText).toHaveBeenCalledWith(
      'https://framefind.app/join/tok-share',
    )
    expect(await screen.findByText(/copied!/i)).toBeInTheDocument()
  })
})
