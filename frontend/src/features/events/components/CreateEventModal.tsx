import { useState, type FormEvent } from 'react'
import { ArrowRight, Lock } from 'lucide-react'
import { ApiError } from '@/shared/api/client'
import { Button } from '@/shared/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { Textarea } from '@/shared/components/ui/textarea'
import { useCreateEvent } from '../hooks'
import type { EventResponse } from '../types'

interface CreateEventModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated?: (event: EventResponse) => void
}

export function CreateEventModal({
  open,
  onOpenChange,
  onCreated,
}: CreateEventModalProps) {
  const [name, setName] = useState('')
  const [date, setDate] = useState('')
  const [location, setLocation] = useState('')
  const [description, setDescription] = useState('')
  const [validationError, setValidationError] = useState<string | null>(null)

  const createMutation = useCreateEvent()

  function resetForm() {
    setName('')
    setDate('')
    setLocation('')
    setDescription('')
    setValidationError(null)
    createMutation.reset()
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      resetForm()
    }
    onOpenChange(nextOpen)
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    const trimmedName = name.trim()
    if (!trimmedName) {
      setValidationError('Event name is required.')
      return
    }
    if (!date) {
      setValidationError('Event date is required.')
      return
    }

    setValidationError(null)

    try {
      const created = await createMutation.mutateAsync({
        name: trimmedName,
        date,
        location: location.trim() || null,
        description: description.trim() || null,
      })
      resetForm()
      onOpenChange(false)
      onCreated?.(created)
    } catch {
      // Error surfaced via createMutation.error
    }
  }

  const serverError =
    createMutation.error instanceof ApiError
      ? createMutation.error.detail
      : createMutation.error?.message

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-[540px] rounded-2xl border border-hairline/80 bg-surface-elevated p-0 shadow-xl sm:max-w-[540px]">
        <DialogHeader className="px-8 pt-8 pb-2">
          <span className="text-[11px] font-medium tracking-[1.1px] uppercase text-ink-muted">
            NEW EVENT
          </span>
          <DialogTitle className="font-serif text-[32px] font-medium leading-10 tracking-[-0.32px] text-ink-strong">
            Create New Event
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-ink-muted">
            Set up a private Event workspace to upload Photos and share an
            Invitation link with Participants.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5 px-8 pb-8">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="event-name" className="text-sm font-medium text-ink-strong">
              Event Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="event-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Convocation 2026"
              className="h-11 rounded-lg border-hairline bg-surface-elevated px-3.5 text-sm placeholder:text-placeholder"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="event-date" className="text-sm font-medium text-ink-strong">
                Event Date <span className="text-destructive">*</span>
              </Label>
              <Input
                id="event-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-11 rounded-lg border-hairline bg-surface-elevated px-3.5 text-sm"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="event-location" className="text-sm font-medium text-ink-strong">
                Location{' '}
                <span className="text-xs font-normal text-ink-muted">(optional)</span>
              </Label>
              <Input
                id="event-location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Main Auditorium"
                className="h-11 rounded-lg border-hairline bg-surface-elevated px-3.5 text-sm placeholder:text-placeholder"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="event-description" className="text-sm font-medium text-ink-strong">
              Description{' '}
              <span className="text-xs font-normal text-ink-muted">(optional)</span>
            </Label>
            <Textarea
              id="event-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief notes about the event..."
              rows={3}
              className="rounded-lg border-hairline bg-surface-elevated px-3.5 py-2.5 text-sm placeholder:text-placeholder"
            />
          </div>

          <div className="flex items-start gap-3 rounded-lg border border-hairline/60 bg-[#f6f3ee] px-4 py-3.5 text-xs leading-5 text-ink-muted">
            <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>
              Photos are stored privately in encrypted cloud storage, and a unique
              Invitation link is generated automatically.
            </p>
          </div>

          {(validationError || serverError) && (
            <p role="alert" className="text-sm text-destructive">
              {validationError ?? serverError}
            </p>
          )}

          <DialogFooter className="mt-2 flex-row justify-end gap-3 bg-transparent border-0 p-0">
            <Button
              type="button"
              variant="secondary"
              onClick={() => handleOpenChange(false)}
              className="h-10 rounded-lg bg-[#e8e2d9] px-5 text-sm font-medium text-ink-strong hover:bg-surface"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending}
              className="h-10 gap-1.5 rounded-lg bg-primary px-5 text-sm font-medium text-white hover:bg-primary-hover"
            >
              {createMutation.isPending ? 'Creating...' : 'Create Event'}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
