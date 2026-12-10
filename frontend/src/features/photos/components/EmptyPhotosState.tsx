import { Camera } from 'lucide-react'

interface EmptyPhotosStateProps {
  isOrganizer: boolean
}

export function EmptyPhotosState({ isOrganizer }: EmptyPhotosStateProps) {
  return (
    <section className="flex flex-col items-center justify-center rounded-xl border border-dashed border-hairline bg-surface-elevated px-6 py-16 text-center">
      <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-[#f0ede9] text-ink-muted">
        <Camera className="size-6" aria-hidden="true" />
      </div>
      <h2 className="font-serif text-xl font-medium text-ink-strong">
        No Photos yet
      </h2>
      <p className="mt-1.5 max-w-md text-sm text-ink-muted">
        {isOrganizer
          ? 'This Event does not have any confirmed Photos yet. Upload Photos to this Event and prepare for face scanning.'
          : 'The Organizer has not uploaded any Photos to this Event yet. Check back soon.'}
      </p>
    </section>
  )
}
