import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Navigate } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '@/app/routes/AppRoutes'
import { mswServer, mockUser } from '@/test/mswServer'

const mockAuthState = {
  isLoaded: true,
  isSignedIn: false,
  userId: 'user_test_123' as string | null,
  getToken: vi.fn<() => Promise<string | null>>(),
  signOut: vi.fn<(opts?: { redirectUrl?: string }) => Promise<void>>(),
}

vi.mock('@clerk/react', () => ({
  useAuth: () => mockAuthState,
  SignIn: ({ fallbackRedirectUrl }: { fallbackRedirectUrl?: string }) =>
    mockAuthState.isSignedIn ? (
      <Navigate to={fallbackRedirectUrl ?? '/events'} replace />
    ) : (
      <div data-testid="clerk-sign-in" data-redirect={fallbackRedirectUrl ?? '/events'}>
        Clerk SignIn
      </div>
    ),
  SignUp: ({ fallbackRedirectUrl }: { fallbackRedirectUrl?: string }) =>
    mockAuthState.isSignedIn ? (
      <Navigate to={fallbackRedirectUrl ?? '/events'} replace />
    ) : (
      <div data-testid="clerk-sign-up" data-redirect={fallbackRedirectUrl ?? '/events'}>
        Clerk SignUp
      </div>
    ),
  UserButton: () => <button type="button">Account</button>,
}))

function renderAt(initialEntry: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('AppRoutes (#45 Foundation & Auth)', () => {
  beforeEach(() => {
    mockAuthState.isLoaded = true
    mockAuthState.isSignedIn = false
    mockAuthState.userId = 'user_test_123'
    mockAuthState.getToken.mockReset().mockResolvedValue('test-clerk-jwt')
    mockAuthState.signOut.mockReset().mockResolvedValue(undefined)
  })

  it('shows the Home Landing Page at / without calling /auth/me when signed out', () => {
    let authMeCalls = 0
    mswServer.use(
      http.get('/api/v1/auth/me', () => {
        authMeCalls += 1
        return HttpResponse.json(mockUser)
      }),
    )

    renderAt('/')

    expect(
      screen.getByRole('heading', { name: /find every moment/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /^sign in$/i })).toHaveAttribute('href', '/sign-in')
    expect(screen.getByRole('link', { name: /^get started$/i })).toHaveAttribute('href', '/sign-up')
    expect(screen.getByRole('link', { name: /join with invitation/i })).toHaveAttribute(
      'href',
      '/sign-in',
    )
    expect(screen.getAllByRole('link', { name: /create an event/i })).toHaveLength(2)
    expect(screen.getAllByRole('img')).toHaveLength(4)
    expect(screen.getByRole('heading', { name: /three private steps/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /built for memories/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /ready to share your next event/i })).toBeInTheDocument()
    expect(authMeCalls).toBe(0)
  })

  it('redirects unauthenticated users from /events to /sign-in', () => {
    renderAt('/events')

    expect(screen.getByTestId('clerk-sign-in')).toHaveAttribute(
      'data-redirect',
      '/events',
    )
    expect(screen.getByText(/your selfie is never stored/i)).toBeInTheDocument()
  })

  it('syncs /api/v1/auth/me with Bearer JWT and redirects /sign-in to /events when signed in', async () => {
    let receivedAuthHeader: string | null = null
    mswServer.use(
      http.get('/api/v1/auth/me', ({ request }) => {
        receivedAuthHeader = request.headers.get('Authorization')
        return HttpResponse.json(mockUser)
      }),
    )

    mockAuthState.isSignedIn = true
    renderAt('/sign-in')

    await waitFor(() => {
      expect(receivedAuthHeader).toBe('Bearer test-clerk-jwt')
    })
    expect(
      await screen.findByRole('heading', { name: /events hub/i }),
    ).toBeInTheDocument()
  })

  it('redirects signed-in users back to a pending /join/:token route after sign-in', async () => {
    mockAuthState.isSignedIn = true
    renderAt('/sign-in?redirect_url=/join/invite-abc')

    expect(
      await screen.findByText(/invitation: invite-abc/i),
    ).toBeInTheDocument()
  })

  it('renders /sign-up inside AuthShell and passes pending redirect_url', () => {
    renderAt('/sign-up?redirect_url=/join/invite-xyz')

    expect(screen.getByTestId('clerk-sign-up')).toHaveAttribute(
      'data-redirect',
      '/join/invite-xyz',
    )
    expect(screen.getByText(/your selfie is never stored/i)).toBeInTheDocument()
  })

  it('shows session verification error with sign-out recovery when /api/v1/auth/me returns 401 while signed in', async () => {
    mswServer.use(
      http.get('/api/v1/auth/me', () => {
        return HttpResponse.json({ detail: 'Invalid token' }, { status: 401 })
      }),
    )

    mockAuthState.isSignedIn = true
    const user = userEvent.setup()
    renderAt('/events')

    expect(
      await screen.findByText(/session verification failed: invalid token/i),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /sign out & try again/i }))
    expect(mockAuthState.signOut).toHaveBeenCalledWith({
      redirectUrl: '/sign-in?redirect_url=%2Fevents',
    })
  })

  it('surfaces FastAPI { detail } error message on non-401 /auth/me failure and retries on click', async () => {
    let attempts = 0
    mswServer.use(
      http.get('/api/v1/auth/me', () => {
        attempts += 1
        if (attempts === 1) {
          return HttpResponse.json(
            { detail: 'Database temporarily unavailable' },
            { status: 500 },
          )
        }
        return HttpResponse.json(mockUser)
      }),
    )

    mockAuthState.isSignedIn = true
    const user = userEvent.setup()
    renderAt('/events')

    expect(
      await screen.findByText(/database temporarily unavailable/i),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /retry/i }))
    expect(
      await screen.findByRole('heading', { name: /events hub/i }),
    ).toBeInTheDocument()
  })

  it('shows loading state while Clerk auth is initializing on a protected route', () => {
    mockAuthState.isLoaded = false
    renderAt('/events')

    expect(screen.getByText(/loading framefind/i)).toBeInTheDocument()
  })

  it('shows Events Hub CTAs and UserButton on the Home Landing Page when signed in', () => {
    mockAuthState.isSignedIn = true
    renderAt('/')

    expect(screen.getByRole('link', { name: /^events hub$/i })).toHaveAttribute('href', '/events')
    expect(screen.getByRole('link', { name: /open events hub/i })).toHaveAttribute('href', '/events')
    expect(screen.getByRole('link', { name: /go to events hub/i })).toHaveAttribute('href', '/events')
    expect(screen.getByRole('button', { name: /account/i })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^sign in$/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^get started$/i })).not.toBeInTheDocument()
  })

  it('hides Home Landing Page auth CTAs while Clerk auth is initializing', () => {
    mockAuthState.isLoaded = false
    renderAt('/')

    expect(screen.queryByRole('link', { name: /^sign in$/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^events hub$/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /create an event/i })).not.toBeInTheDocument()
  })

  it('rejects open-redirect targets like //evil.com and /\\evil.com', () => {
    renderAt('/sign-in?redirect_url=//evil.com')
    expect(screen.getByTestId('clerk-sign-in')).toHaveAttribute(
      'data-redirect',
      '/events',
    )

    renderAt('/sign-in?redirect_url=/\\evil.com')
    expect(screen.getAllByTestId('clerk-sign-in')[1]).toHaveAttribute(
      'data-redirect',
      '/events',
    )
  })

  it('formats FastAPI 422 array detail errors cleanly instead of [object Object]', async () => {
    mswServer.use(
      http.get('/api/v1/auth/me', () => {
        return HttpResponse.json(
          { detail: [{ msg: 'Field required' }, { msg: 'Invalid format' }] },
          { status: 422 },
        )
      }),
    )

    mockAuthState.isSignedIn = true
    renderAt('/events')

    expect(
      await screen.findByText(/field required; invalid format/i),
    ).toBeInTheDocument()
  })
})
