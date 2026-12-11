import { Navigate } from 'react-router-dom'
import { vi } from 'vitest'

export interface MockAuthState {
  isLoaded: boolean
  isSignedIn: boolean
  userId: string | null
  getToken: ReturnType<typeof vi.fn<() => Promise<string | null>>>
  signOut: ReturnType<
    typeof vi.fn<(opts?: { redirectUrl?: string }) => Promise<void>>
  >
}

export function createMockAuthState(isSignedIn = false): MockAuthState {
  return {
    isLoaded: true,
    isSignedIn,
    userId: 'user_test_123',
    getToken: vi.fn<() => Promise<string | null>>(),
    signOut: vi.fn<(opts?: { redirectUrl?: string }) => Promise<void>>(),
  }
}

export function resetMockAuthState(
  state: MockAuthState,
  isSignedIn: boolean,
): void {
  state.isLoaded = true
  state.isSignedIn = isSignedIn
  state.userId = 'user_test_123'
  state.getToken.mockReset().mockResolvedValue('test-clerk-jwt')
  state.signOut.mockReset().mockResolvedValue(undefined)
}

export function createClerkMock(state: MockAuthState) {
  return {
    useAuth: () => state,
    useUser: () => ({
      isLoaded: state.isLoaded,
      isSignedIn: state.isSignedIn,
      user: state.isSignedIn
        ? {
            fullName: 'Clara Vance',
            primaryEmailAddress: { emailAddress: 'clara@framefind.io' },
            imageUrl: null,
          }
        : null,
    }),
    SignIn: ({ fallbackRedirectUrl }: { fallbackRedirectUrl?: string }) =>
      state.isSignedIn ? (
        <Navigate to={fallbackRedirectUrl ?? '/events'} replace />
      ) : (
        <div
          data-testid="clerk-sign-in"
          data-redirect={fallbackRedirectUrl ?? '/events'}
        >
          Clerk SignIn
        </div>
      ),
    SignUp: ({ fallbackRedirectUrl }: { fallbackRedirectUrl?: string }) =>
      state.isSignedIn ? (
        <Navigate to={fallbackRedirectUrl ?? '/events'} replace />
      ) : (
        <div
          data-testid="clerk-sign-up"
          data-redirect={fallbackRedirectUrl ?? '/events'}
        >
          Clerk SignUp
        </div>
      ),
    UserButton: () => <button type="button">Account</button>,
  }
}
