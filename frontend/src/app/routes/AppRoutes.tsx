import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import { SignInPage, SignUpPage } from '@/app/pages/AuthPages'
import { EventsHubPage } from '@/app/pages/EventsHubPage'
import { HomePage } from '@/app/pages/HomePage'
import { ProtectedRoute } from '@/app/routes/ProtectedRoute'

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
                <Route path="/events" element={<EventsHubPage />} />
                <Route path="/join/:token" element={<InvitationPlaceholder />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    )
}