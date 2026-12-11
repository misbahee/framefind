import type { ReactNode } from 'react'
import { ClerkProvider } from '@clerk/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { ApiError } from '@/shared/api/client'

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 30_000,
            retry: (failureCount, error) => {
                if (error instanceof ApiError && [401, 403, 404].includes(error.status)) {
                    return false
                }
                return failureCount < 1
            },
        },
    },
})

const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

export function AppProviders({ children }: { children: ReactNode }) {
    if (!publishableKey) {
        throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY in frontend/.env.local')
    }

    return (
        <ClerkProvider publishableKey={publishableKey} afterSignOutUrl="/">
            <QueryClientProvider client={queryClient}>
                <BrowserRouter>{children}</BrowserRouter>
            </QueryClientProvider>
        </ClerkProvider>
    )
}