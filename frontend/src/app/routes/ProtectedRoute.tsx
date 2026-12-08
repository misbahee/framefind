import { useAuth } from '@clerk/react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { ApiError } from '@/shared/api/client'
import { Button } from '@/shared/components/ui/button'
import { useCurrentUser } from '@/shared/hooks/useCurrentUser'

export function ProtectedRoute() {
    const { isLoaded, isSignedIn, signOut } = useAuth()
    const location = useLocation()
    const { isPending, isError, error, refetch } = useCurrentUser()

    if (!isLoaded) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-canvas text-muted-foreground">
                Loading FrameFind...
            </div>
        )
    }

    const redirectTo = encodeURIComponent(`${location.pathname}${location.search}`)

    if (!isSignedIn) {
        return <Navigate to={`/sign-in?redirect_url=${redirectTo}`} replace />
    }

    if (isPending) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-canvas text-muted-foreground">
                Loading FrameFind...
            </div>
        )
    }

    if (isError) {
        const isUnauthorized = error instanceof ApiError && error.status === 401

        return (
            <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas p-6 text-center">
                <p className="text-sm text-destructive">
                    {isUnauthorized
                        ? `Session verification failed: ${error.detail}`
                        : `Could not sync your account: ${error.message}`}
                </p>
                {isUnauthorized ? (
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => void signOut({ redirectUrl: `/sign-in?redirect_url=${redirectTo}` })}
                    >
                        Sign Out & Try Again
                    </Button>
                ) : (
                    <Button type="button" variant="outline" onClick={() => void refetch()}>
                        Retry
                    </Button>
                )}
            </div>
        )
    }

    return <Outlet />
}