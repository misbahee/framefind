import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import { SignInPage, SignUpPage } from '@/app/pages/AuthPages'
import { EventsHubPage } from '@/app/pages/EventsHubPage'
import { HomePage } from '@/app/pages/HomePage'
import { JoinInvitationPage } from '@/app/pages/JoinInvitationPage'
import { ProtectedRoute } from '@/app/routes/ProtectedRoute'

function EventWorkspacePlaceholder() {
    const { eventId } = useParams<{ eventId: string }>()
    return (
        <main className="mx-auto max-w-5xl p-8">
            <h1 className="font-serif text-3xl font-medium">Event Workspace: {eventId}</h1>
            <p className="mt-2 text-sm text-muted-foreground">Coming next in Issue #48.</p>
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
                <Route path="/events" element={<EventsHubPage />} />
                <Route path="/events/:eventId" element={<EventWorkspacePlaceholder />} />
                <Route path="/join/:token" element={<JoinInvitationPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    )
}