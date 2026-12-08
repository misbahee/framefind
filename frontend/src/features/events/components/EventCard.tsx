import { Calendar, Camera, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import { StatusPill } from '@/shared/components/StatusPill'
import { Badge } from '@/shared/components/ui/badge'
import { cn } from '@/shared/utils/cn'
import type { EventResponse } from '../types'

function formatEventDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number)
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr
  const [year, month, day] = parts
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  }).format(new Date(year, month - 1, day))
}

interface EventCardProps {
  event: EventResponse
  highlighted?: boolean
}

export function EventCard({ event, highlighted = false }: EventCardProps) {
  return (
    <Link
      to={`/events/${event.id}`}
      data-highlighted={highlighted ? 'true' : undefined}
      className={cn(
        'group flex flex-col overflow-hidden rounded-xl border border-hairline bg-surface-elevated transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
        highlighted && 'ring-2 ring-primary ring-offset-2 ring-offset-auth-canvas',
      )}
    >
      <div className="aspect-video w-full bg-[#f0ede9]">
        {event.cover_url ? (
          <img
            src={event.cover_url}
            alt={`${event.name} cover`}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2">
            <Camera className="size-8 text-ink-muted" aria-hidden="true" />
            <span className="text-[11px] font-medium tracking-[0.22px] text-ink-muted">
              No cover photo yet
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <Badge
              variant="outline"
              className="h-auto border-hairline px-2 py-0.5 text-[11px] font-medium tracking-[0.55px] uppercase text-ink-muted"
            >
              {event.is_organizer ? 'ORGANIZER' : 'PARTICIPANT'}
            </Badge>
            <StatusPill status={event.status} />
          </div>

          <h2 className="font-serif text-xl font-medium leading-7 text-ink-strong group-hover:text-primary">
            {event.name}
          </h2>

          {event.description && (
            <p className="line-clamp-2 text-sm leading-5 text-ink-muted">
              {event.description}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-hairline pt-3 text-xs text-ink-muted">
          <span className="inline-flex shrink-0 items-center gap-1.5">
            <Calendar className="size-3.5" aria-hidden="true" />
            {formatEventDate(event.date)}
          </span>

          {event.location && (
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{event.location}</span>
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}
