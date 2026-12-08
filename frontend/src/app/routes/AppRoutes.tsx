import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import { SignInPage, SignUpPage } from '@/app/pages/AuthPages'
import { HomePage } from '@/app/pages/HomePage'
import { ProtectedRoute } from '@/app/routes/ProtectedRoute'

function EventsHubPlaceholder() {
    return (
        <main className="mx-auto max-w-5xl p-8">
            <h1 className="font-serif text-3xl font-medium">Events Hub</h1>
            <p className="mt-2 text-sm text-muted-foreground">Coming next in Issue #46.</p>
        </main>
    )
}

function InvitationPlaceholder() {
    const { token } = useParams<{ token: string }>()
    return (
        <main className="mx-auto max-w-3xl p-8">
            <h1 className="font-serif text-2xl font-medium">Invitation: {token}</h1>
        </main>
    )
}

export function AppRoutes() {
    return (
        <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/sign-in/*" element={<SignInPage />} />
            <Route path="/sign-up/*" element={<SignUpPage />} />
            <Route element={<ProtectedRoute />}>
                <Route path="/events" element={<EventsHubPlaceholder />} />
                <Route path="/join/:token" element={<InvitationPlaceholder />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    )
}