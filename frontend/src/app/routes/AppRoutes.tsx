import { Navigate, Route, Routes } from 'react-router-dom'
import { SignInPage, SignUpPage } from '@/app/pages/AuthPages'
import { EventsHubPage } from '@/app/pages/EventsHubPage'
import { EventWorkspacePage } from '@/app/pages/EventWorkspacePage'
import { HomePage } from '@/app/pages/HomePage'
import { JoinInvitationPage } from '@/app/pages/JoinInvitationPage'
import { MatchedMomentsPage } from '@/app/pages/MatchedMomentsPage'
import { SelfieSearchPage } from '@/app/pages/SelfieSearchPage'
import { ProtectedRoute } from '@/app/routes/ProtectedRoute'

export function AppRoutes() {
    return (
        <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/sign-in/*" element={<SignInPage />} />
            <Route path="/sign-up/*" element={<SignUpPage />} />
            <Route element={<ProtectedRoute />}>
                <Route path="/events" element={<EventsHubPage />} />
                <Route path="/events/:eventId" element={<EventWorkspacePage />} />
                <Route path="/events/:eventId/search" element={<SelfieSearchPage />} />
                <Route path="/events/:eventId/matches" element={<MatchedMomentsPage />} />
                <Route path="/join/:token" element={<JoinInvitationPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    )
}
