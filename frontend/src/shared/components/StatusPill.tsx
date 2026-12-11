import { cn } from '@/shared/utils/cn'
import { Badge } from '@/shared/components/ui/badge'
import type { EventStatus } from '@/features/events/types'
import type { PhotoStatus } from '@/features/photos/types'

type Status = EventStatus | PhotoStatus

const STATUS_STYLES: Record<Status, string> = {
  CREATED: 'bg-[#ebe8e3] text-ink-muted',
  UPLOADING: 'bg-[#ebe8e3] text-ink-muted',
  PENDING: 'bg-[#ebe8e3] text-ink-muted',
  PROCESSING: 'bg-[#fbddc7] text-[#574333]',
  READY: 'bg-[#d2e6ea] text-[#384a4d]',
  COMPLETED: 'bg-[#d2e6ea] text-[#384a4d]',
  FAILED: 'bg-failed-bg text-destructive',
}

interface StatusPillProps {
  status: Status
  className?: string
}

export function StatusPill({ status, className }: StatusPillProps) {
  return (
    <Badge
      className={cn(
        'h-auto px-2.5 py-0.5 text-[11px] font-medium tracking-[0.22px]',
        STATUS_STYLES[status],
        className,
      )}
    >
      {status}
    </Badge>
  )
}
