import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import type { UserResponse } from '@/shared/types/auth'

export const mockUser: UserResponse = {
  id: 'user-uuid-1',
  external_auth_id: 'user_clerk_123',
  created_at: '2026-12-02T09:30:00Z',
}

export const mswServer = setupServer(
  http.get('/api/v1/auth/me', () => {
    return HttpResponse.json(mockUser)
  }),
  http.get('/api/v1/events', () => {
    return HttpResponse.json([])
  }),
  http.get('/api/v1/invitations/:token', () => {
    return HttpResponse.json({
      event_id: 'evt-default',
      event_name: 'Sample Invitation Event',
      date: '2026-11-28',
      location: 'Main Auditorium',
      description: 'Sample event description',
      already_joined: false,
    })
  }),
)
