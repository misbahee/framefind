import { useUser } from '@clerk/react'
import { ArrowLeft, ArrowRight, Calendar, Camera, Lock, MapPin } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getErrorMessage } from '@/shared/api/client'
import { Button, buttonVariants } from '@/shared/components/ui/button'
import { cn } from '@/shared/utils/cn'
import { formatEventDate } from '@/shared/utils/date'
import { useInvitation, useJoinEvent } from '@/features/events/hooks'

export function JoinInvitationPage() {
  const { token } = useParams<{ token: string }>()
  const navigate = useNavigate()
  const { user } = useUser()

  const { data: invitation, isPending, isError, error } = useInvitation(token)
  const joinMutation = useJoinEvent()

  const displayName = user?.fullName ?? user?.username ?? 'Participant'
  const initials = displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  async function handleJoin() {
    if (!invitation || !token) return
    try {
      const result = await joinMutation.mutateAsync({
        eventId: invitation.event_id,
        invitationToken: token,
      })
      navigate(`/events/${result.event_id}`)
    } catch {
      // Error surfaced via joinMutation.error
    }
  }

  const loadErrorDetail = getErrorMessage(
    error,
    'Unable to load Invitation. Please check your connection and try again.',
  )

  const joinErrorDetail = joinMutation.error
    ? getErrorMessage(joinMutation.error, 'Unable to join Event.')
    : null

  return (
    <div className="min-h-screen bg-auth-canvas">
      <header className="mx-auto flex max-w-[1280px] items-center justify-between px-4 py-5 sm:px-6">
        <Link
          to="/"
          className="flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-white">
            <Camera className="size-4" aria-hidden="true" />
          </span>
          <span className="font-serif text-xl font-medium tracking-[-0.5px] text-ink-strong">
            FrameFind
          </span>
        </Link>

        <div className="flex items-center gap-2.5 rounded-full border border-hairline bg-surface-elevated py-1.5 pr-3 pl-1.5">
          <span className="flex size-7 items-center justify-center rounded-full bg-[#e8e2d9] text-xs font-medium text-ink-strong">
            {initials}
          </span>
          <span className="max-w-[140px] truncate text-xs font-medium text-ink-strong">
            {displayName}
          </span>
        </div>
      </header>

      <main className="flex min-h-[calc(100vh-84px)] items-center justify-center px-4 py-8 sm:px-6">
        <div className="w-full max-w-[520px] rounded-xl border border-hairline bg-surface-elevated p-6 sm:p-10">
          {isPending ? (
            <div className="flex animate-pulse flex-col gap-4">
              <div className="h-6 w-36 rounded-full bg-surface" />
              <div className="h-9 w-3/4 rounded bg-surface" />
              <div className="h-16 w-full rounded-lg bg-surface" />
              <div className="h-12 w-full rounded-lg bg-surface" />
            </div>
          ) : isError || !invitation ? (
            <div className="flex flex-col items-start gap-4">
              <span className="rounded-full bg-failed-bg px-3 py-1 text-[11px] font-medium tracking-[0.55px] uppercase text-failed-ink">
                INVITATION UNAVAILABLE
              </span>
              <h1 className="font-serif text-2xl font-medium text-ink-strong sm:text-3xl">
                Unable to open Invitation
              </h1>
              <p role="alert" className="text-sm leading-relaxed text-ink-muted">
                {loadErrorDetail}
              </p>
              <Link
                to="/events"
                className={cn(
                  buttonVariants({ variant: 'secondary' }),
                  'mt-2 h-10 gap-2 rounded-lg bg-[#e8e2d9] px-5 text-sm font-medium text-ink-strong hover:bg-surface',
                )}
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Back to Events Hub
              </Link>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div>
                <span className="inline-block rounded-full bg-[#e8e2d9] px-3 py-1 text-[11px] font-medium tracking-[0.55px] uppercase text-[#494640]">
                  PRIVATE INVITATION
                </span>
              </div>

              <h1 className="font-serif text-[28px] font-medium leading-9 tracking-[-0.32px] text-ink-strong sm:text-[32px] sm:leading-10">
                {invitation.event_name}
              </h1>

              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline/60 bg-[#f6f3ee] px-3 py-1.5 text-xs font-medium text-ink-muted">
                  <Calendar className="size-3.5" aria-hidden="true" />
                  {formatEventDate(invitation.date)}
                </span>

                {invitation.location && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline/60 bg-[#f6f3ee] px-3 py-1.5 text-xs font-medium text-ink-muted">
                    <MapPin className="size-3.5" aria-hidden="true" />
                    {invitation.location}
                  </span>
                )}
              </div>

              {invitation.description && (
                <p className="pt-1 text-base leading-6 text-ink-muted">
                  {invitation.description}
                </p>
              )}

              <div className="flex items-start gap-3 rounded-lg border border-hairline/50 bg-[#f6f3ee] p-4 text-sm leading-relaxed text-ink-muted">
                <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <p>
                  Joining lets you view Event Photos and find moments of yourself
                  using an ephemeral Selfie—never stored.
                </p>
              </div>

              {joinErrorDetail && (
                <p role="alert" className="text-sm text-destructive">
                  {joinErrorDetail}
                </p>
              )}

              <div className="flex flex-col items-center gap-4 pt-2">
                {invitation.already_joined ? (
                  <Link
                    to={`/events/${invitation.event_id}`}
                    className={cn(
                      buttonVariants({ size: 'lg' }),
                      'h-12 w-full justify-center gap-2 rounded-lg bg-primary text-sm font-medium text-white hover:bg-primary-hover',
                    )}
                  >
                    Open Event
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                ) : (
                  <Button
                    type="button"
                    onClick={handleJoin}
                    disabled={joinMutation.isPending}
                    className="h-12 w-full justify-center gap-2 rounded-lg bg-primary text-sm font-medium text-white hover:bg-primary-hover"
                  >
                    {joinMutation.isPending ? 'Joining Event...' : 'Join Event'}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Button>
                )}

                <Link
                  to="/events"
                  className="inline-flex items-center gap-1.5 py-1 text-xs font-medium text-ink-muted hover:text-ink-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                >
                  <ArrowLeft className="size-3.5" aria-hidden="true" />
                  Back to Events Hub
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
