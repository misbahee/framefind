import { useAuth } from '@clerk/react'
import { useQuery } from '@tanstack/react-query'
import { apiRequest } from '@/shared/api/client'
import type { UserResponse } from '@/shared/types/auth'

export function useCurrentUser() {
    const { isLoaded, isSignedIn, userId, getToken } = useAuth()

    return useQuery({
        queryKey: ['auth', 'me', userId],
        queryFn: () => apiRequest<UserResponse>('/auth/me', getToken),
        enabled: Boolean(isLoaded && isSignedIn),
    })
}