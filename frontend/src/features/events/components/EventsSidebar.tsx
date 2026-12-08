import { useAuth, useUser } from '@clerk/react'
import { Calendar, Camera, LayoutGrid, LogOut, Plus, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/shared/components/ui/button'
import { cn } from '@/shared/utils/cn'
import { EVENT_FILTER_META, type EventFilter } from '../types'

interface EventsSidebarProps {
  filter: EventFilter
  onFilterChange: (filter: EventFilter) => void
  counts: Record<EventFilter, number>
  onCreateClick: () => void
}

const NAV_ITEMS: Array<{
  id: EventFilter
  icon: typeof LayoutGrid
}> = [
  { id: 'all', icon: LayoutGrid },
  { id: 'organized', icon: Calendar },
  { id: 'joined', icon: Users },
]

export function EventsSidebar({
  filter,
  onFilterChange,
  counts,
  onCreateClick,
}: EventsSidebarProps) {
  const { signOut } = useAuth()
  const { user } = useUser()

  const displayName = user?.fullName ?? user?.username ?? 'FrameFind User'
  const email = user?.primaryEmailAddress?.emailAddress ?? ''
  const initials = displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <aside className="flex w-full shrink-0 flex-col justify-between border-b border-hairline bg-[#f6f3ee] px-4 py-6 lg:fixed lg:inset-y-0 lg:left-0 lg:w-[240px] lg:border-r lg:border-b-0">
      <div className="flex flex-col gap-6">
        <Link
          to="/"
          className="flex items-center gap-2.5 px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-white">
            <Camera className="size-4" aria-hidden="true" />
          </span>
          <span className="font-serif text-xl font-medium tracking-[-0.5px] text-ink-strong">
            FrameFind
          </span>
        </Link>

        <Button
          type="button"
          onClick={onCreateClick}
          className="h-10 w-full justify-center gap-2 rounded-lg bg-primary text-sm font-medium text-white hover:bg-primary-hover"
        >
          <Plus className="size-4" aria-hidden="true" />
          Create Event
        </Button>

        <nav aria-label="Event filters" className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const active = filter === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onFilterChange(item.id)}
                className={cn(
                  'flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  active
                    ? 'bg-[#e5e2dd] text-ink-strong'
                    : 'text-ink-muted hover:bg-[#ebe8e3]',
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="size-[18px]" aria-hidden="true" />
                  {EVENT_FILTER_META[item.id].sidebar}
                </span>
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 text-[11px] font-medium tracking-[0.22px]',
                    active
                      ? 'border border-hairline bg-surface-elevated text-ink-muted'
                      : 'bg-[#f0ede9] text-ink-muted',
                  )}
                >
                  {counts[item.id]}
                </span>
              </button>
            )
          })}
        </nav>
      </div>

      <div className="mt-6 border-t border-hairline pt-4">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-hairline bg-surface-elevated p-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            {user?.imageUrl ? (
              <img
                src={user.imageUrl}
                alt={displayName}
                className="size-8 shrink-0 rounded-full border border-hairline object-cover"
              />
            ) : (
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-surface text-xs font-medium text-ink-strong">
                {initials}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-ink-strong">
                {displayName}
              </p>
              {email && (
                <p className="truncate text-xs text-ink-muted">{email}</p>
              )}
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Sign out"
            onClick={() => void signOut({ redirectUrl: '/' })}
            className="shrink-0 text-ink-muted hover:text-ink-strong"
          >
            <LogOut className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </aside>
  )
}
