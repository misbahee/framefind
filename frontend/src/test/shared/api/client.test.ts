import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiRequest } from '@/shared/api/client'
import { mswServer } from '@/test/mswServer'

describe('apiRequest base URL resolution (#53)', () => {
    afterEach(() => {
        vi.unstubAllEnvs()
    })

    it.each<{
        label: string
        envValue: string | undefined
        path: string
        expectedUrl: string
        expectedPathname: string
    }>([
        {
            label: 'VITE_API_BASE_URL is undefined',
            envValue: undefined,
            path: '/events',
            expectedUrl: '/api/v1/events',
            expectedPathname: '/api/v1/events',
        },
        {
            label: 'VITE_API_BASE_URL is empty',
            envValue: '',
            path: '/events',
            expectedUrl: '/api/v1/events',
            expectedPathname: '/api/v1/events',
        },
        {
            label: 'VITE_API_BASE_URL has a trailing slash',
            envValue: 'https://framefind-api.hf.space/',
            path: '/api/v1/events',
            expectedUrl: 'https://framefind-api.hf.space/api/v1/events',
            expectedPathname: 'https://framefind-api.hf.space/api/v1/events',
        },
        {
            label: 'VITE_API_BASE_URL has no trailing slash',
            envValue: 'https://framefind-api.hf.space',
            path: '/events',
            expectedUrl: 'https://framefind-api.hf.space/api/v1/events',
            expectedPathname: 'https://framefind-api.hf.space/api/v1/events',
        },
    ])('resolves cleanly when $label', async ({ envValue, path, expectedUrl, expectedPathname }) => {
        if (envValue !== undefined) {
            vi.stubEnv('VITE_API_BASE_URL', envValue)
        }
        let captured = ''
        mswServer.use(
            http.get(expectedUrl, ({ request }) => {
                captured = envValue ? request.url : new URL(request.url).pathname
                return HttpResponse.json({ ok: true })
            }),
        )

        const result = await apiRequest<{ ok: boolean }>(path, async () => null)

        expect(result).toEqual({ ok: true })
        expect(captured).toBe(expectedPathname)
    })
})
