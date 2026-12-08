import { useMemo, useState } from 'react'
import { Calendar, Plus, Search } from 'lucide-react'
import { ApiError } from '@/shared/api/client'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { cn } from '@/shared/utils/cn'
import { CreateEventModal } from '@/features/events/components/CreateEventModal'
import { EventCard } from '@/features/events/components/EventCard'
import { EventsSidebar } from '@/features/events/components/EventsSidebar'
import { ShareInvitationModal } from '@/features/events/components/ShareInvitationModal'
import { useEvents } from '@/features/events/hooks'
import { EVENT_FILTER_META, type EventFilter } from '@/features/events/types'

const FILTER_ORDER: EventFilter[] = ['all', 'organized', 'joined']

export function EventsHubPage() {
  const [filter, setFilter] = useState<EventFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [highlightedEventId, setHighlightedEventId] = useState<string | null>(null)
  const [shareEventId, setShareEventId] = useState<string | null>(null)

  const { data: events = [], isPending, isError, error, refetch } = useEvents()

  const counts = useMemo<Record<EventFilter, number>>(() => {
    const organized = events.filter((event) => event.is_organizer).length
    return {
      all: events.length,
      organized,
      joined: events.length - organized,
    }
  }, [events])

  const filteredEvents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return events.filter((event) => {
      if (filter === 'organized' && !event.is_organizer) return false
      if (filter === 'joined' && event.is_organizer) return false
      if (!query) return true
      return (
        event.name.toLowerCase().includes(query) ||
        (event.location?.toLowerCase().includes(query) ?? false) ||
        (event.description?.toLowerCase().includes(query) ?? false)
      )
    })
  }, [events, filter, searchQuery])

  return (
    <div className="min-h-screen bg-auth-canvas lg:pl-[240px]">
      <EventsSidebar
        filter={filter}
        onFilterChange={setFilter}
        counts={counts}
        onCreateClick={() => setIsCreateOpen(true)}
      />

      <main className="mx-auto max-w-[1440px] p-6 sm:p-8">
        <header className="flex flex-col gap-4 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium tracking-[1.1px] uppercase text-ink-muted">
              OVERVIEW
            </span>
            <h1 className="font-serif text-[32px] font-medium leading-10 tracking-[-0.32px] text-ink-strong">
              {EVENT_FILTER_META[filter].sidebar}
            </h1>
          </div>

          <div className="relative w-full sm:w-[288px]">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search events..."
              aria-label="Search events"
              className="h-10 rounded-lg border-hairline bg-surface-elevated pl-9 text-sm placeholder:text-ink-muted"
            />
          </div>
        </header>

        <div className="flex flex-wrap items-center gap-2 pb-6">
          {FILTER_ORDER.map((id) => {
            const active = filter === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={cn(
                  'rounded-full px-4 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  active
                    ? 'bg-primary text-white'
                    : 'bg-[#e8e2d9] text-ink-strong hover:bg-surface',
                )}
              >
                {`${EVENT_FILTER_META[id].tab} (${counts[id]})`}
              </button>
            )
          })}
        </div>

        {isPending ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((slot) => (
              <div
                key={slot}
                className="h-[340px] animate-pulse rounded-xl border border-hairline bg-surface-elevated"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-xl border border-hairline bg-surface-elevated p-8 text-center">
            <p className="text-sm text-destructive">
              {error instanceof ApiError
                ? error.detail
                : 'Failed to load events.'}
            </p>
            <Button
              type="button"
              variant="secondary"
              onClick={() => void refetch()}
              className="mt-4"
            >
              Retry
            </Button>
          </div>
        ) : events.length === 0 ? (
          <section className="flex flex-col items-center justify-center rounded-xl border border-dashed border-hairline bg-surface-elevated px-6 py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-surface text-primary">
              <Calendar className="size-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-serif text-2xl font-medium text-ink-strong">
              No events yet
            </h2>
            <p className="mt-2 max-w-md text-sm text-ink-muted">
              Create your first Event workspace to upload Photos and invite
              Participants, or open an Invitation link shared with you.
            </p>
            <Button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className="mt-6 h-10 gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-white hover:bg-primary-hover"
            >
              <Plus className="size-4" aria-hidden="true" />
              Create Event
            </Button>
          </section>
        ) : filteredEvents.length === 0 ? (
          <section className="rounded-xl border border-hairline bg-surface-elevated px-6 py-12 text-center">
            <h2 className="font-serif text-xl font-medium text-ink-strong">
              No matching events
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Try adjusting your search query or switching Event filters.
            </p>
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {filteredEvents.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                highlighted={event.id === highlightedEventId}
                onShare={setShareEventId}
              />
            ))}
          </div>
        )}
      </main>

      <CreateEventModal
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        onCreated={(created) => {
          setFilter('all')
          setSearchQuery('')
          setHighlightedEventId(created.id)
        }}
      />

      {shareEventId && (
        <ShareInvitationModal
          eventId={shareEventId}
          open={true}
          onOpenChange={(open) => {
            if (!open) setShareEventId(null)
          }}
        />
      )}
    </div>
  )
}
